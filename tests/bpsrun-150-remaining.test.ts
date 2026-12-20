// Test classification: unit
// Review status: Not Reviewed
// Evidence: synthetic
// Scope: Remaining BPSRUN-150 debt coverage for raceWithAbort, listFiles, supervisor tenant partitioning, OpenAPI securityRequirements AND/OR + OAuth scopes, secret-safe error codes, admission/executeRun bounds, and runSuite output artifacts; no external network or real secrets.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, it } from "node:test";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { executeRun } from "../src/run-lifecycle/executor.js";
import {
  releaseLeases,
  reserveLeases,
  runCleanup,
} from "../src/run-settings/data.js";
import { prepareRunSettings } from "../src/run-settings/settings.js";
import type { RunSettingsInput } from "../src/run-settings/types.js";
import { raceWithAbort } from "../src/shared/abort.js";
import {
  classifyErrorCategory,
  withErrorCode,
} from "../src/shared/error-code.js";
import { listFiles } from "../src/shared/files.js";
import { diffInventories } from "../src/versioning/diff.js";
import { buildInventory } from "../src/versioning/inventory.js";
import { admission } from "../src/workflows/admission.js";
import { pinnedOperation } from "../src/workflows/client.js";
import {
  createLocalEngine,
  createRunSupervisor,
  type Access,
} from "../src/workflows/engine.js";
import {
  featureText,
  readFeature,
  simulateFeature,
} from "../src/workflows/feature.js";

const origin = "http://127.0.0.1:4010";
const journey = {
  revision: 1,
  steps: [
    {
      id: "health",
      method: "GET",
      path: "/health",
      status: 200,
      maxMs: 500,
    },
  ],
};

function makeSettings(customerId: string, projectId = "p1"): RunSettingsInput {
  return {
    scope: { customerId, projectId },
    environment: "nonproduction",
    customerExecutionApproved: true,
    destinations: [{ origin, methods: ["GET"] }],
    bindings: [
      {
        caseId: "health",
        caseRevision: 1,
        recipeId: "recipe",
        recipeRevision: 1,
        dataRevision: 1,
      },
    ],
    limits: { timeoutMs: 1000, maxConcurrency: 1, maxRequestsPerSecond: 100 },
    credentialRefs: [],
    dataRefs: [],
    explicitScopes: [],
  };
}

describe("M2 raceWithAbort", () => {
  it("rejects immediately when signal is already aborted without starting work", async () => {
    let started = false;
    const controller = new AbortController();
    controller.abort(new Error("already stopped"));
    await assert.rejects(
      raceWithAbort(
        controller.signal,
        () => {
          started = true;
          return Promise.resolve("ok");
        },
        () => new Error("custom abort"),
      ),
      /already stopped/,
    );
    assert.equal(started, false);
  });

  it("rejects with custom abort error mid-wait and suppresses late rejection", async () => {
    let rejectLate: ((err: Error) => void) | undefined;
    const controller = new AbortController();
    const pending = raceWithAbort(
      controller.signal,
      () =>
        new Promise<string>((_, reject) => {
          rejectLate = reject;
        }),
      () => new Error("custom abort"),
    );
    controller.abort();
    await assert.rejects(pending, /custom abort/);
    rejectLate?.(new Error("late boom"));
    await new Promise((resolve) => setImmediate(resolve));
  });

  it("resolves normally when operation finishes before abort", async () => {
    const controller = new AbortController();
    const value = await raceWithAbort(
      controller.signal,
      () => Promise.resolve(42),
      () => new Error("should not abort"),
    );
    assert.equal(value, 42);
  });
});

describe("M3 listFiles", () => {
  it("returns sorted relative files, ignores directories, and handles allowMissing", () => {
    const root = mkdtempSync(join(tmpdir(), "uaf-files-"));
    try {
      const missing = join(root, "absent");
      assert.deepEqual(listFiles(missing, { allowMissing: true }), []);
      assert.throws(() => listFiles(missing));
      mkdirSync(join(root, "b"), { recursive: true });
      mkdirSync(join(root, "a"), { recursive: true });
      writeFileSync(join(root, "z.txt"), "z");
      writeFileSync(join(root, "b", "two.txt"), "2");
      writeFileSync(join(root, "a", "one.txt"), "1");
      assert.deepEqual(listFiles(root), [
        join("a", "one.txt"),
        join("b", "two.txt"),
        "z.txt",
      ]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe("M5 supervisor tenant partitioning", () => {
  it("isolates per-tenant run capacity and cleans up empty tenant buckets on disposal", async () => {
    const shared = createRunSupervisor();
    const engine = createLocalEngine(
      (scope) => ({
        origin,
        settings: makeSettings(scope.customerId, scope.projectId),
        journey,
        fixture: () => Promise.resolve({ status: 200, body: {} }),
      }),
      { validate: () => Promise.resolve("current") },
      shared,
    );
    const tenantA: Access = {
      customerId: "tenant-a",
      projectId: "p1",
      expiresAt: Date.now() + 60_000,
      permissions: ["run", "read", "cancel"],
    };
    const tenantB: Access = {
      customerId: "tenant-b",
      projectId: "p1",
      expiresAt: Date.now() + 60_000,
      permissions: ["run", "read", "cancel"],
    };

    const runIdsA: string[] = [];
    for (let i = 0; i < 256; i += 1) {
      const ticket = await engine.submit(tenantA, {
        version: 1,
        suite: "health",
        revision: 1,
        retryKey: `run-${String(i)}`,
      });
      assert.equal(ticket.status, "accepted");
      runIdsA.push(ticket.runId);
    }

    await assert.rejects(
      engine.submit(tenantA, {
        version: 1,
        suite: "health",
        revision: 1,
        retryKey: "overflow",
      }),
      /Local run capacity reached/,
    );

    // Tenant B is unaffected by Tenant A reaching its 256-run cap.
    const ticketB = await engine.submit(tenantB, {
      version: 1,
      suite: "health",
      revision: 1,
      retryKey: "b-1",
    });
    assert.equal(ticketB.status, "accepted");
    assert.equal((await engine.read(tenantB, ticketB.runId)).exitCode, 0);
    await assert.rejects(engine.read(tenantA, ticketB.runId), /Access denied/);
    const firstA = runIdsA[0];
    assert.ok(firstA);
    await assert.rejects(engine.read(tenantB, firstA), /Access denied/);
    await engine.dispose(tenantB, ticketB.runId);

    // Disposing one run frees capacity only for Tenant A.
    await engine.dispose(tenantA, firstA);
    const replacement = await engine.submit(tenantA, {
      version: 1,
      suite: "health",
      revision: 1,
      retryKey: "replacement",
    });
    assert.equal(replacement.status, "accepted");
    await engine.dispose(tenantA, replacement.runId);
    for (const id of runIdsA.slice(1)) {
      await engine.dispose(tenantA, id);
    }
  });
});

describe("M6 OpenAPI securityRequirements preservation and diffing", () => {
  function opWithSecurity(security: unknown) {
    return buildInventory({
      paths: {
        "/widgets": {
          get: {
            operationId: "listWidgets",
            security,
            responses: { "200": { description: "ok" } },
          },
        },
      },
    }).operations;
  }

  it("preserves OAuth scopes, AND/OR alternatives, and optional {} alongside the existing security field", () => {
    const ops = opWithSecurity([
      { oauth: ["widgets:write", "widgets:read", "widgets:read"], apiKey: [] },
      {},
    ]);
    const op = ops[0];
    assert.ok(op);
    assert.deepEqual(op.security, ["apiKey", "oauth"]);
    assert.deepEqual(op.securityRequirements, [
      { apiKey: [], oauth: ["widgets:read", "widgets:write"] },
      {},
    ]);
  });

  it("detects scope changes, AND-vs-OR changes, and optional-auth {} without false positives on reordering", () => {
    const oauthRead = opWithSecurity([{ oauth: ["read"] }]);
    const oauthWrite = opWithSecurity([{ oauth: ["read", "write"] }]);
    assert.deepEqual(
      diffInventories(oauthRead, oauthWrite).changed[0]?.reasons,
      ["authentication requirements changed"],
    );

    const combinedAnd = opWithSecurity([{ oauth: ["read"], apiKey: [] }]);
    const alternativeOr = opWithSecurity([{ oauth: ["read"] }, { apiKey: [] }]);
    assert.deepEqual(
      diffInventories(combinedAnd, alternativeOr).changed[0]?.reasons,
      ["authentication requirements changed"],
    );

    const requiredAuth = opWithSecurity([{ bearer: [] }]);
    const optionalAuth = opWithSecurity([{ bearer: [] }, {}]);
    assert.deepEqual(
      diffInventories(requiredAuth, optionalAuth).changed[0]?.reasons,
      ["authentication requirements changed"],
    );

    const reorderedOr = opWithSecurity([{ apiKey: [] }, { oauth: ["read"] }]);
    assert.deepEqual(diffInventories(alternativeOr, reorderedOr).changed, []);
  });

  it("falls back to the security scheme-name list when securityRequirements is absent", () => {
    const baseOps = opWithSecurity([{ bearer: [] }]).map(
      ({ securityRequirements: _omitted, ...rest }) => rest,
    );
    const changed = opWithSecurity([{ apiKey: [] }]).map(
      ({ securityRequirements: _omitted, ...rest }) => rest,
    );
    assert.equal(diffInventories(baseOps, changed).breaking, true);
    assert.equal(diffInventories(baseOps, baseOps).breaking, false);
  });

  it("lets operation-level empty security: [] override doc-level security", () => {
    const { operations } = buildInventory({
      security: [{ bearer: [] }],
      paths: {
        "/public": {
          get: {
            operationId: "getPublic",
            security: [],
            responses: { "200": { description: "ok" } },
          },
        },
      },
    });
    assert.deepEqual(operations[0]?.security, []);
    assert.deepEqual(operations[0].securityRequirements, []);
  });
});

describe("M8 secret-safe structured error codes", () => {
  it("classifies errors into static allowlisted categories without leaking messages or prototype keys", () => {
    assert.equal(
      classifyErrorCategory(
        Object.assign(new Error("secret-msg"), { code: "ETIMEDOUT" }),
      ),
      "timeout",
    );
    assert.equal(
      classifyErrorCategory(
        Object.assign(new Error("secret-msg"), { killed: true }),
      ),
      "timeout",
    );
    assert.equal(
      classifyErrorCategory(
        Object.assign(new Error("secret-msg"), { name: "AbortError" }),
      ),
      "aborted",
    );
    assert.equal(
      classifyErrorCategory(
        Object.assign(new Error("secret-msg"), { code: "EACCES" }),
      ),
      "permission_denied",
    );
    assert.equal(
      classifyErrorCategory(
        Object.assign(new Error("secret-msg"), { code: "ENOENT" }),
      ),
      "not_found",
    );
    assert.equal(
      classifyErrorCategory(
        Object.assign(new Error("secret-msg"), { code: "ECONNREFUSED" }),
      ),
      "network_error",
    );
    assert.equal(
      classifyErrorCategory(new SyntaxError("secret-json")),
      "invalid_json",
    );
    assert.equal(
      classifyErrorCategory(
        Object.assign(new Error("secret"), { name: "ZodError" }),
      ),
      "validation_error",
    );
    assert.equal(
      classifyErrorCategory(
        Object.assign(new Error("secret"), { status: 502 }),
      ),
      "process_error",
    );
    assert.equal(
      classifyErrorCategory(
        Object.assign(new Error("secret"), { code: "toString" }),
      ),
      "unknown_error",
    );
    assert.equal(classifyErrorCategory("raw-secret-string"), "unknown_error");
    const tagged = withErrorCode(new Error("safe"), "ERR_STATIC");
    assert.equal(tagged.code, "ERR_STATIC");
  });

  it("attaches static errorCode on reserveLeases rejection without leaking secret error text", async () => {
    const result = await reserveLeases(
      ["rec-1"],
      { customerId: "c1", projectId: "p1" },
      {
        reserve: () =>
          Promise.reject(
            Object.assign(new Error("Bearer sk_test_secret_value"), {
              code: "ETIMEDOUT",
            }),
          ),
        release: () => Promise.resolve(),
      },
    );
    assert.deepEqual(result, {
      ok: false,
      blocked: [
        {
          ref: "rec-1",
          reason: "lease-unavailable",
          errorCode: "ERR_DATA_LEASE_TIMEOUT",
        },
      ],
    });
    assert.doesNotMatch(JSON.stringify(result), /sk_test_secret_value|Bearer/);
  });

  it("attaches static error codes on readFeature failures without leaking raw input", () => {
    const secretText = "secret-input-token";
    const cases: [string, string][] = [
      ["x".repeat(4097), "ERR_FEATURE_TOO_LARGE"],
      [
        `Feature: ${secretText}\n  Scenario: bad`,
        "ERR_FEATURE_VALIDATION_ERROR",
      ],
      [
        featureText({
          scenario: "widgets",
          credential: "session",
          record: "widget",
          expected: true,
        }) + "  # trailing\n",
        "ERR_FEATURE_MISMATCH",
      ],
      [":::invalid gherkin " + secretText, "ERR_FEATURE_INVALID_SYNTAX"],
    ];
    for (const [input, expectedCode] of cases) {
      assert.throws(
        () => readFeature(input),
        (err: unknown) => {
          assert.ok(err instanceof Error);
          assert.equal(err.message, "Unsupported feature");
          assert.equal((err as { code?: unknown }).code, expectedCode);
          assert.doesNotMatch(err.message, new RegExp(secretText));
          return true;
        },
      );
    }
  });

  it("preserves exact frozen return shapes and withholds secrets in pinnedOperation, releaseLeases, runCleanup, and simulateFeature", async () => {
    const scope = { customerId: "c1", projectId: "p1" };
    const ready = await prepareRunSettings(
      {
        ...makeSettings("c1", "p1"),
        destinations: [{ origin, methods: ["GET", "POST"] }],
        credentialRefs: [
          {
            name: "session",
            scope,
            source: { kind: "env", variable: "SESSION" },
          },
        ],
        dataRefs: [{ id: "widget", scope }],
        bindings: [
          {
            caseId: "widgets",
            caseRevision: 1,
            recipeId: "recipe",
            recipeRevision: 1,
            dataRevision: 1,
          },
        ],
      },
      { bindings: { validate: () => Promise.resolve("current") } },
    );
    assert.equal(ready.ok, true);
    const hash = "a".repeat(64);
    const call = pinnedOperation(
      {
        hash,
        versions: ["1.0.0"],
        origin,
        method: "GET",
        path: "/health",
        credential: "session",
      },
      ready.snapshot,
    );
    const okRes = await call({ hash, version: "1.0.0" }, () =>
      Promise.resolve(200),
    );
    assert.deepEqual(Object.keys(okRes), ["status"]);
    assert.equal(okRes.status, 200);
    const errRes = await call({ hash, version: "1.0.0" }, () =>
      Promise.reject(new Error("Bearer sk_test_secret_value")),
    );
    assert.deepEqual(Object.keys(errRes), ["status"]);
    assert.equal(errRes.status, "uncertain");
    assert.doesNotMatch(JSON.stringify(errRes), /sk_test_secret_value|Bearer/);
    const outOfRangeRes = await call({ hash, version: "1.0.0" }, () =>
      Promise.resolve(999),
    );
    assert.deepEqual(outOfRangeRes, { status: "uncertain" });

    const releaseReport = await releaseLeases(
      { r1: "l1", r2: "l2" },
      "failed",
      {
        reserve: () => Promise.resolve({ status: "missing" }),
        release: (id) =>
          id === "l2"
            ? Promise.reject(new Error("Bearer sk_test_secret_value"))
            : Promise.resolve(),
      },
    );
    assert.deepEqual(Object.keys(releaseReport), ["released", "unresolved"]);
    assert.deepEqual(releaseReport, { released: ["r1"], unresolved: ["r2"] });
    assert.doesNotMatch(
      JSON.stringify(releaseReport),
      /sk_test_secret_value|Bearer/,
    );

    const cleanupReport = await runCleanup(
      [{ id: "o1", ownerScope: scope, createdByRun: true }],
      scope,
      () => Promise.reject(new Error("Bearer sk_test_secret_value")),
    );
    assert.deepEqual(Object.keys(cleanupReport), [
      "status",
      "removed",
      "skipped",
      "unresolved",
    ]);
    assert.deepEqual(cleanupReport, {
      status: "incomplete",
      removed: [],
      skipped: [],
      unresolved: ["o1"],
    });
    assert.doesNotMatch(
      JSON.stringify(cleanupReport),
      /sk_test_secret_value|Bearer/,
    );

    const featureOutcome = await simulateFeature(
      featureText({
        scenario: "widgets",
        credential: "session",
        record: "widget",
        expected: true,
      }),
      ready.snapshot,
      origin,
      {
        reviewVersion: 1,
        leaseVersion: 1,
        lease: {
          reserve: () => Promise.resolve({ status: "reserved", leaseId: "l1" }),
          release: () => Promise.resolve(),
        },
        env: { SESSION: "sk_test_secret_value" },
        simulate: () =>
          Promise.reject(new Error("Bearer sk_test_secret_value")),
      },
      new AbortController().signal,
    );
    assert.equal(featureOutcome, "error");
  });
});

describe("M10 runSuite and limit boundary checks", () => {
  it("runs a compiled node:test fixture file in a child process and writes junit.xml and spec.txt", async () => {
    const dir = mkdtempSync(join(tmpdir(), "uaf-suite-"));
    try {
      const fixtureFile = join(dir, "sample.test.mjs");
      writeFileSync(
        fixtureFile,
        'import { it } from "node:test"; import assert from "node:assert/strict"; it("passes", () => { assert.equal(1, 1); });\n',
      );
      const suiteModule = pathToFileURL(
        resolve(import.meta.dirname, "..", "src", "runner", "suite.js"),
      ).href;
      const driverFile = join(dir, "driver.mjs");
      writeFileSync(
        driverFile,
        `import { runSuite } from ${JSON.stringify(suiteModule)};\nconst totals = await runSuite(${JSON.stringify(fixtureFile)}, ${JSON.stringify(dir)}, new URL("http://127.0.0.1:4010"));\nconsole.log("TOTALS:" + JSON.stringify(totals));\n`,
      );
      const { stdout } = await promisify(execFile)(
        process.execPath,
        [driverFile],
        { env: { PATH: process.env.PATH } },
      );
      const totalsLine = stdout
        .split("\n")
        .find((line) => line.startsWith("TOTALS:"));
      assert.ok(totalsLine, stdout);
      assert.deepEqual(JSON.parse(totalsLine.slice("TOTALS:".length)), {
        total: 1,
        passed: 1,
        failed: 0,
        skipped: 0,
      });
      assert.equal(existsSync(join(dir, "junit.xml")), true);
      assert.equal(existsSync(join(dir, "spec.txt")), true);
      assert.match(
        readFileSync(join(dir, "junit.xml"), "utf8"),
        /sample\.test\.mjs/,
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("rejects non-positive and non-integer concurrency and rate limits", async () => {
    for (const bad of [0, -1, 1.5, Number.NaN]) {
      await assert.rejects(
        executeRun([{ id: "s1", run: () => Promise.resolve("pass") }], {
          timeoutMs: 1000,
          maxConcurrency: bad,
        }),
        RangeError,
      );
      assert.throws(() => admission(bad, 1), RangeError);
      assert.throws(() => admission(1, bad), RangeError);
    }
  });
});
