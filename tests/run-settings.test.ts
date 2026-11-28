// Test classification: component
// Review status: Not Reviewed
// Evidence: synthetic
// Scope: run-settings admission (snapshot, scope, destinations, credentials, bindings) with in-memory ports; it does not call a real TCM, TDM, secret store or target.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  approveRequest,
  prepareRunSettings,
  resolveCredentials,
  type BindingValidator,
  type RunSettingsInput,
} from "../src/run-settings/index.js";

const scope = { customerId: "cust-a", projectId: "proj-1" };
const current: BindingValidator = {
  validate: () => Promise.resolve("current"),
};

function input(overrides: Partial<RunSettingsInput> = {}): RunSettingsInput {
  return {
    scope,
    environment: "nonproduction",
    customerExecutionApproved: true,
    destinations: [
      { origin: "http://127.0.0.1:4010", methods: ["GET", "POST"] },
    ],
    credentialRefs: [
      {
        name: "api-token",
        scope,
        source: { kind: "env", variable: "UAF_API_TOKEN" },
      },
    ],
    dataRefs: [{ id: "recipe-7", scope }],
    bindings: [
      {
        caseId: "case-1",
        caseRevision: 3,
        recipeId: "recipe-7",
        recipeRevision: 2,
        dataRevision: 5,
      },
    ],
    limits: { timeoutMs: 5_000, maxRequestsPerSecond: 5, maxConcurrency: 2 },
    explicitScopes: [],
    ...overrides,
  };
}

describe("Given an approved nonproduction target with valid references", () => {
  it("When a run is prepared, then it uses a frozen, hashed snapshot of the settings", async () => {
    const result = await prepareRunSettings(input(), { bindings: current });

    assert.equal(result.ok, true);
    assert.ok(result.ok);
    assert.ok(Object.isFrozen(result.snapshot));
    assert.ok(Object.isFrozen(result.snapshot.destinations));
    assert.match(result.snapshot.hash, /^[0-9a-f]{64}$/);
    const again = await prepareRunSettings(input(), { bindings: current });
    assert.ok(again.ok);
    assert.equal(again.snapshot.hash, result.snapshot.hash);
    const changed = await prepareRunSettings(
      input({
        limits: {
          timeoutMs: 6_000,
          maxRequestsPerSecond: 5,
          maxConcurrency: 2,
        },
      }),
      { bindings: current },
    );
    assert.ok(changed.ok);
    assert.notEqual(changed.snapshot.hash, result.snapshot.hash);
  });
});

describe("Given required settings are absent", () => {
  it("When a run is requested without execution approval, destinations, or bindings, then each missing prerequisite is named and nothing is admitted", async () => {
    const result = await prepareRunSettings(
      input({
        customerExecutionApproved: false,
        destinations: [],
        bindings: [],
      }),
      { bindings: current },
    );

    assert.ok(!result.ok);
    assert.deepEqual(result.problems.map((p) => p.code).sort(), [
      "bindings-missing",
      "destinations-missing",
      "execution-not-approved",
    ]);
  });

  it("When a limit is missing or not positive, then the run is not admitted", async () => {
    const result = await prepareRunSettings(
      input({
        limits: { timeoutMs: 0, maxRequestsPerSecond: 5, maxConcurrency: 2 },
      }),
      { bindings: current },
    );

    assert.ok(!result.ok);
    assert.deepEqual(
      result.problems.map((p) => p.code),
      ["limit-invalid"],
    );
  });
});

describe("Given references that belong to another customer or project", () => {
  it("When a credential or data reference is out of scope, then it is rejected without revealing its contents", async () => {
    const other = { customerId: "cust-b", projectId: "proj-9" };
    const result = await prepareRunSettings(
      input({
        credentialRefs: [
          {
            name: "other-token",
            scope: other,
            source: { kind: "env", variable: "OTHER_SECRET_VAR" },
          },
        ],
        dataRefs: [{ id: "other-recipe", scope: other }],
      }),
      { bindings: current },
    );

    assert.ok(!result.ok);
    assert.deepEqual(
      result.problems.map((p) => p.code),
      ["reference-out-of-scope", "reference-out-of-scope"],
    );
    const text = JSON.stringify(result.problems);
    assert.doesNotMatch(text, /OTHER_SECRET_VAR|cust-b|proj-9/);
  });
});

describe("Given an approved destination policy", () => {
  async function snapshot(overrides: Partial<RunSettingsInput> = {}) {
    const result = await prepareRunSettings(input(overrides), {
      bindings: current,
    });
    assert.ok(result.ok);
    return result.snapshot;
  }

  it("When a request targets an unapproved origin, method, or userinfo, then it is blocked", async () => {
    const snap = await snapshot();

    assert.equal(
      approveRequest(snap, {
        url: "http://127.0.0.1:4010/health",
        method: "GET",
      }).allowed,
      true,
    );
    for (const [url, method] of [
      ["http://127.0.0.1:4011/health", "GET"],
      ["https://127.0.0.1:4010/health", "GET"],
      ["http://localhost:4010/health", "GET"],
      ["http://user:pw@127.0.0.1:4010/health", "GET"],
      ["http://127.0.0.1:4010/items/1", "DELETE"],
    ] as const) {
      assert.equal(
        approveRequest(snap, { url, method }).allowed,
        false,
        `${method} ${url}`,
      );
    }
  });

  it("When a redirect location leaves the approved origin, then it is blocked before it is followed", async () => {
    const snap = await snapshot();

    const decision = approveRequest(snap, {
      url: "http://192.0.2.1/x",
      method: "GET",
    });

    assert.equal(decision.allowed, false);
  });

  it("When a server is declared only by an imported specification, then it grants no approval", async () => {
    const snap = await snapshot();

    const decision = approveRequest(snap, {
      url: "https://api.declared-by-spec.example/v1/users",
      method: "GET",
    });

    assert.equal(decision.allowed, false);
  });

  it("When production or a destructive method is requested without explicit scope, then the run is not admitted", async () => {
    const prod = await prepareRunSettings(
      input({ environment: "production" }),
      { bindings: current },
    );
    const destructive = await prepareRunSettings(
      input({
        destinations: [
          { origin: "http://127.0.0.1:4010", methods: ["GET", "DELETE"] },
        ],
      }),
      { bindings: current },
    );
    const scoped = await prepareRunSettings(
      input({
        destinations: [
          { origin: "http://127.0.0.1:4010", methods: ["GET", "DELETE"] },
        ],
        explicitScopes: ["destructive"],
      }),
      { bindings: current },
    );

    assert.ok(!prod.ok);
    assert.deepEqual(
      prod.problems.map((p) => p.code),
      ["production-not-permitted"],
    );
    assert.ok(!destructive.ok);
    assert.deepEqual(
      destructive.problems.map((p) => p.code),
      ["destructive-not-permitted"],
    );
    assert.ok(scoped.ok);
  });
});

describe("Given credential references resolved at run time", () => {
  it("When the variable is set in the customer environment, then the value is resolved from it and never stored in the snapshot", async () => {
    const result = await prepareRunSettings(input(), { bindings: current });
    assert.ok(result.ok);

    const resolved = resolveCredentials(result.snapshot, {
      UAF_API_TOKEN: "synthetic-token-value",
    });

    assert.ok(resolved.ok);
    assert.equal(resolved.values["api-token"], "synthetic-token-value");
    assert.doesNotMatch(
      JSON.stringify(result.snapshot),
      /synthetic-token-value/,
    );
  });

  it("When the variable is missing, then the missing reference is named without its value and no credential is returned", async () => {
    const result = await prepareRunSettings(input(), { bindings: current });
    assert.ok(result.ok);

    const resolved = resolveCredentials(result.snapshot, {});

    assert.ok(!resolved.ok);
    assert.deepEqual(resolved.problems, [
      {
        code: "credential-missing",
        message:
          "Credential reference api-token is not available in the customer environment.",
      },
    ]);
  });
});

describe("Given jointly approved case, recipe and data revisions", () => {
  for (const status of ["stale", "revoked", "unavailable"] as const) {
    it(`When validation reports ${status}, then the run is not admitted and never falls back to approved`, async () => {
      const result = await prepareRunSettings(input(), {
        bindings: { validate: () => Promise.resolve(status) },
      });

      assert.ok(!result.ok);
      assert.deepEqual(
        result.problems.map((p) => p.code),
        [`binding-${status}`],
      );
    });
  }

  it("When the validator throws, then the run is not admitted", async () => {
    const result = await prepareRunSettings(input(), {
      bindings: { validate: () => Promise.reject(new Error("offline")) },
    });

    assert.ok(!result.ok);
    assert.deepEqual(
      result.problems.map((p) => p.code),
      ["binding-unavailable"],
    );
  });

  it("When validation runs, then it receives the exact revisions and scope", async () => {
    const seen: unknown[] = [];
    await prepareRunSettings(input(), {
      bindings: {
        validate: (binding, s) => {
          seen.push({ binding, s });
          return Promise.resolve("current");
        },
      },
    });

    assert.deepEqual(seen, [
      {
        binding: {
          caseId: "case-1",
          caseRevision: 3,
          recipeId: "recipe-7",
          recipeRevision: 2,
          dataRevision: 5,
        },
        s: scope,
      },
    ]);
  });
});
