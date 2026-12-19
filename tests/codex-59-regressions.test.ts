// Test classification: unit
// Review status: Not Reviewed
// Evidence: synthetic
// Scope: Regression coverage for BPSRUN-149 (mid-wait abort preserves completed journey steps) and safe BPSRUN-150 fixes across origin policy, admission, executor, credentials, leases, monitor, inventory, diff, archive, and all 17 package exports.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";
import { parseExactOrigin } from "../src/net/origin-policy.js";
import { createArchive } from "../src/report/archive.js";
import { executeRun } from "../src/run-lifecycle/executor.js";
import { createRateLimiter } from "../src/run-lifecycle/rate-limit.js";
import { resolveCredentials } from "../src/run-settings/credentials.js";
import { reserveLeases } from "../src/run-settings/data.js";
import { prepareRunSettings } from "../src/run-settings/settings.js";
import type { RunSettingsInput } from "../src/run-settings/types.js";
import { diffInventories } from "../src/versioning/diff.js";
import { buildInventory } from "../src/versioning/inventory.js";
import { admission } from "../src/workflows/admission.js";
import { createLocalEngine, type Access } from "../src/workflows/engine.js";
import { runJourney } from "../src/workflows/journey.js";
import { createMonitor } from "../src/workflows/monitor.js";

const scope = { customerId: "customer", projectId: "project-1" };
const origin = "http://127.0.0.1:4010";
const baseSettings: RunSettingsInput = {
  scope,
  environment: "nonproduction",
  customerExecutionApproved: true,
  destinations: [{ origin, methods: ["GET"] }],
  bindings: [
    {
      caseId: "widgets",
      caseRevision: 1,
      recipeId: "recipe",
      recipeRevision: 1,
      dataRevision: 1,
    },
  ],
  limits: { timeoutMs: 5000, maxConcurrency: 1, maxRequestsPerSecond: 1 },
  credentialRefs: [],
  dataRefs: [],
  explicitScopes: [],
};

describe("BPSRUN-149 rate limiter and journey cancellation", () => {
  it("aborts createRateLimiter.acquire mid-wait without consuming the rate slot", async () => {
    let now = 0;
    let releaseSleep: (() => void) | undefined;
    const limiter = createRateLimiter(1, {
      now: () => now,
      sleep: () =>
        new Promise<void>((resolveSleep) => {
          releaseSleep = resolveSleep;
        }),
    });
    await limiter.acquire();
    const controller = new AbortController();
    const pending = limiter.acquire(controller.signal);
    controller.abort(new Error("stop waiting"));
    await assert.rejects(pending, /stop waiting/);
    releaseSleep?.();
    now = 1000;
    // Slot should remain reusable at t=1000 instead of shifted to t=2000.
    await limiter.acquire();
  });

  it("preserves completed step results when runJourney aborts mid-wait in limiter.acquire()", async () => {
    const ready = await prepareRunSettings(baseSettings, {
      bindings: { validate: () => Promise.resolve("current") },
    });
    assert.equal(ready.ok, true);
    const controller = new AbortController();
    let calls = 0;
    const results = await runJourney(
      {
        revision: 1,
        steps: [
          {
            id: "stepOne",
            method: "GET",
            path: "/first",
            status: 200,
            maxMs: 500,
          },
          {
            id: "stepTwo",
            method: "GET",
            path: "/second",
            status: 200,
            maxMs: 500,
          },
          {
            id: "stepThree",
            method: "GET",
            path: "/third",
            status: 200,
            maxMs: 500,
          },
        ],
      },
      ready.snapshot,
      origin,
      () => {
        calls += 1;
        setTimeout(() => {
          controller.abort();
        }, 25);
        return Promise.resolve({ status: 200, body: { ok: true } });
      },
      controller.signal,
    );
    assert.equal(calls, 1);
    assert.equal(results.length, 3);
    assert.equal(results[0]?.status, "passed");
    assert.equal(results[1]?.status, "cancelled");
    assert.equal(results[2]?.status, "cancelled");
  });

  it("preserves completed step results inside createLocalEngine when cancelled mid-wait", async () => {
    const identity: Access = {
      ...scope,
      expiresAt: Date.now() + 60_000,
      permissions: ["run", "read", "cancel"],
    };
    const state: { cancelRun?: () => void } = {};
    const local = createLocalEngine(
      () => ({
        origin,
        settings: baseSettings,
        journey: {
          revision: 1,
          steps: [
            {
              id: "first",
              method: "GET",
              path: "/first",
              status: 200,
              maxMs: 500,
            },
            {
              id: "second",
              method: "GET",
              path: "/second",
              status: 200,
              maxMs: 500,
            },
          ],
        },
        fixture: () => {
          setTimeout(() => {
            state.cancelRun?.();
          }, 25);
          return Promise.resolve({ status: 200, body: {} });
        },
      }),
      { validate: () => Promise.resolve("current") },
    );
    const ticket = await local.submit(identity, {
      version: 1,
      suite: "widgets",
      revision: 1,
      retryKey: "mid-wait-cancel",
    });
    assert.equal(ticket.status, "accepted");
    state.cancelRun = () => {
      local.cancel(identity, ticket.runId);
    };
    const outcome = await local.read(identity, ticket.runId);
    assert.equal(outcome.result.outcome, "cancelled");
    assert.equal(outcome.steps[0]?.id, "first");
    assert.equal(outcome.steps[0].status, "passed");
    await local.dispose(identity, ticket.runId);
  });
});

describe("BPSRUN-150 safe regression guards", () => {
  it("M1 rejects invalid ports and credentials in parseExactOrigin", () => {
    assert.equal(
      parseExactOrigin("http://127.0.0.1:99999", { loopback: "ip-only" }),
      undefined,
    );
    assert.equal(
      parseExactOrigin("http://user:pass@127.0.0.1:8080", {
        loopback: "ip-only",
      }),
      undefined,
    );
    assert.ok(
      parseExactOrigin("http://127.0.0.1:8080", { loopback: "ipv4-only" }),
    );
  });

  it("M5 rejects maxConcurrency <= 0, guards double release, blocks prototype env keys, and rejects duplicate refs/origins", async () => {
    await assert.rejects(
      executeRun([{ id: "s1", run: () => Promise.resolve("pass") }], {
        timeoutMs: 1000,
        maxConcurrency: 0,
      }),
      RangeError,
    );

    const gate = admission(1, 100);
    gate.release();
    gate.release();
    const signal = new AbortController().signal;
    await gate.acquire(signal);
    let secondAcquired = false;
    const second = gate.acquire(signal).then(() => {
      secondAcquired = true;
    });
    await new Promise((resolveTick) => setTimeout(resolveTick, 20));
    assert.equal(secondAcquired, false);
    gate.release();
    await second;
    gate.release();

    const ready = await prepareRunSettings(
      {
        ...baseSettings,
        credentialRefs: [
          {
            name: "proto",
            scope,
            source: { kind: "env", variable: "toString" },
          },
        ],
      },
      { bindings: { validate: () => Promise.resolve("current") } },
    );
    assert.equal(ready.ok, true);
    const resolved = resolveCredentials(ready.snapshot, {});
    assert.equal(resolved.ok, false);

    const dupOrigin = await prepareRunSettings(
      {
        ...baseSettings,
        destinations: [
          { origin, methods: ["GET"] },
          { origin, methods: ["POST"] },
        ],
      },
      { bindings: { validate: () => Promise.resolve("current") } },
    );
    assert.equal(dupOrigin.ok, false);

    let reservedCalls = 0;
    const dupLease = await reserveLeases(["rec-1", "rec-1"], scope, {
      reserve: () => {
        reservedCalls += 1;
        return Promise.resolve({ status: "reserved", leaseId: "l-1" });
      },
      release: () => Promise.resolve(),
    });
    assert.equal(dupLease.ok, false);
    assert.equal(reservedCalls, 0);
  });

  it("M5 compares monitor checkpoint plans canonically regardless of key order", () => {
    const plan = {
      interval: 5 as const,
      threshold: 2,
      recovery: 2,
      revision: 1,
      settingsHash: "a".repeat(64),
      destination: "slack" as const,
      routing: {
        customerId: "c1",
        projectId: "p1",
        monitorId: "m1",
        destinationId: "d1",
      },
    };
    const reordered = {
      destination: "slack" as const,
      settingsHash: "a".repeat(64),
      revision: 1,
      recovery: 2,
      threshold: 2,
      interval: 5 as const,
      routing: {
        destinationId: "d1",
        monitorId: "m1",
        projectId: "p1",
        customerId: "c1",
      },
    };
    const monitor = createMonitor(
      plan,
      {
        permitted: () => true,
        run: () => Promise.resolve("pass"),
        send: () => Promise.resolve(),
        canNotify: () => true,
      },
      {
        version: 1,
        plan: reordered,
        history: [],
        pending: [],
        last: -1,
        paused: true,
        incident: false,
        failures: 0,
        passes: 0,
      },
    );
    assert.equal(monitor.plan.interval, 5);
  });

  it("M6 applies (name, in) parameter overrides and detects added/removed requestBody", () => {
    const before = buildInventory({
      paths: {
        "/items": {
          parameters: [{ name: "x-id", in: "header", required: false }],
          post: {
            operationId: "createItem",
            parameters: [{ name: "x-id", in: "header", required: true }],
            responses: { "200": {} },
          },
        },
      },
    });
    assert.equal(before.operations[0]?.parameters.length, 1);
    assert.equal(before.operations[0].parameters[0]?.required, true);

    const afterAdded = buildInventory({
      paths: {
        "/items": {
          post: {
            operationId: "createItem",
            requestBody: {
              required: false,
              content: { "application/json": { schema: { type: "object" } } },
            },
            responses: { "200": {} },
          },
        },
      },
    });
    const addedDiff = diffInventories(before.operations, afterAdded.operations);
    assert.ok(
      addedDiff.changed[0]?.reasons.includes("request body added"),
      JSON.stringify(addedDiff),
    );
    const removedDiff = diffInventories(
      afterAdded.operations,
      before.operations,
    );
    assert.ok(
      removedDiff.changed[0]?.reasons.includes("request body removed"),
      JSON.stringify(removedDiff),
    );
  });

  it("M7 reads single archive entries without scanning the entire Map", () => {
    let iterations = 0;
    class CountingMap extends Map<string, string> {
      override keys(): MapIterator<string> {
        iterations += 1;
        return super.keys();
      }
      override [Symbol.iterator](): MapIterator<[string, string]> {
        iterations += 1;
        return super[Symbol.iterator]();
      }
    }
    const backing = new CountingMap();
    const archive = createArchive(backing, 1000, () => 100);
    const binding = {
      customerId: "c1",
      projectId: "p1",
      runId: "r1",
      scenario: "s1",
      snapshot: "b".repeat(64),
    };
    archive.upload(binding, { ...binding, version: 1, status: "passed" });
    iterations = 0;
    const hit = archive.read(binding);
    assert.equal(hit?.status, "passed");
    assert.equal(iterations, 0);
  });

  it("M10 resolves all 17 package.json export subpaths at runtime", async () => {
    const pkg = JSON.parse(
      readFileSync(
        resolve(import.meta.dirname, "..", "..", "package.json"),
        "utf8",
      ),
    ) as { exports: Record<string, { default: string }> };
    const entries = Object.entries(pkg.exports);
    assert.equal(entries.length, 17);
    for (const [subpath, target] of entries) {
      const mod = (await import(
        resolve(import.meta.dirname, "..", "..", target.default)
      )) as Record<string, unknown>;
      assert.ok(Object.keys(mod).length > 0, `empty export for ${subpath}`);
    }
  });
});
