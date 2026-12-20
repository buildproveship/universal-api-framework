// Test classification: integration
// Review status: Not Reviewed
// Evidence: synthetic
// Scope: scoped standalone execution with approved in-process fixtures, no network or hosted identity provider.
import { EventEmitter, once } from "node:events";
import assert from "node:assert/strict";
import { test } from "node:test";
import { createLocalEngine, type Access } from "../src/workflows/engine.js";
import {
  fromSource,
  toSource,
  reviewPlan,
  type LocalFixture,
} from "../src/workflows/journey.js";
import { runRunner } from "../src/runner/cli.js";
import { exitCodeFor } from "../src/runner/summary.js";
const scope = { customerId: "customer", projectId: "one" };
const identity: Access = {
  ...scope,
  expiresAt: Date.now() + 60000,
  permissions: ["run", "read", "cancel"],
};
const origin = "http://127.0.0.1:4010";
const settings = {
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
  limits: { timeoutMs: 1000, maxConcurrency: 1, maxRequestsPerSecond: 100 },
  credentialRefs: [],
  dataRefs: [],
  explicitScopes: [],
} as const;
const first = {
  id: "select",
  method: "GET",
  path: "/widget",
  status: 200,
  capture: "id",
  maxMs: 500,
};
const next = {
  id: "verify",
  method: "GET",
  path: "/widgets",
  status: 200,
  from: "select",
  expect: { field: "active", value: true },
  maxMs: 500,
};
const journey = { revision: 1, steps: [first, next] };
const input = { suite: "widgets", revision: 1, version: 1, retryKey: "one" };
function engine(fixture: LocalFixture, current = true) {
  return createLocalEngine(() => ({ origin, settings, journey, fixture }), {
    validate: () => Promise.resolve(current ? "current" : "revoked"),
  });
}
test("declarative requests round trip without evaluating code or allowing ambiguous bindings", () => {
  assert.deepEqual(fromSource(toSource(journey)), journey);
  assert.throws(() => fromSource("export default call();"));
  for (const steps of [
    [next],
    [first, first],
    [{ ...first, capture: "token" }],
    [{ ...first, path: "//remote" }],
    [{ ...first, method: "POST" }],
  ])
    assert.throws(() => reviewPlan({ revision: 1, steps }));
});
test("pinned scenario passes only the selected ID, retains safe failure evidence and deduplicates retries", async () => {
  const paths: string[] = [];
  const local = engine(({ path }) => {
    paths.push(path);
    return Promise.resolve({
      status: 200,
      body: { id: "item", active: false, secret: "private" },
    });
  });
  const run = await local.submit(identity, input);
  assert.equal(run.status, "accepted");
  assert.deepEqual(await local.submit(identity, input), {
    status: "duplicate",
    runId: run.runId,
  });
  assert.equal(
    (await local.submit(identity, { ...input, suite: "other" })).status,
    "conflict",
  );
  const result = await local.read(identity, run.runId);
  assert.equal(result.result.outcome, "assertion-failure");
  assert.equal(result.steps[1]?.reason, "Business assertion failed");
  assert.doesNotMatch(JSON.stringify(result), /private/);
  assert.deepEqual(paths, ["/widget", "/widgets/item"]);
  result.steps.pop();
  assert.equal((await local.read(identity, run.runId)).steps.length, 2);
  await assert.rejects(
    local.read({ ...identity, customerId: "other" }, run.runId),
  );
  assert.throws(() => {
    local.cancel({ ...identity, permissions: [] }, run.runId);
  });
});
test("invalid admission never calls a fixture", async () => {
  let calls = 0;
  const fixture = () => {
    calls++;
    return Promise.resolve({ status: 200, body: {} });
  };
  await assert.rejects(
    engine(fixture).submit({ ...identity, expiresAt: 0 }, input),
  );
  await assert.rejects(
    engine(fixture).submit(identity, { ...input, version: 2 }),
  );
  await assert.rejects(
    engine(fixture).submit({ ...identity, projectId: "other" }, input),
  );
  await assert.rejects(engine(fixture, false).submit(identity, input));
  assert.equal(calls, 0);
});
test("missing binding blocks dependent call and cancellation keeps honest outcome", async () => {
  for (const cancel of [true, false]) {
    const local = engine(() =>
      cancel
        ? new Promise<never>(() => undefined)
        : Promise.resolve({ status: 200, body: {} }),
    );
    const run = await local.submit(identity, input);
    if (run.status !== "accepted") throw new Error();
    if (cancel) local.cancel(identity, run.runId);
    const result = await local.read(identity, run.runId);
    if (cancel) assert.equal(result.result.outcome, "cancelled");
    else assert.equal(result.steps[1]?.status, "blocked");
  }
});
test("only reviewed suites and safe run references reach the runner, skips alone fail", async () => {
  for (const options of [
    { BPS_SUITE: "unknown" },
    { BPS_RUN_ID: "../outside" },
  ])
    assert.equal(
      await runRunner(
        { BPS_BASE_URL: origin, ...options },
        { log: () => undefined, runSuite: () => Promise.reject(new Error()) },
      ),
      2,
    );
  assert.equal(exitCodeFor({ passed: 0, total: 1, failed: 0, skipped: 1 }), 1);
});

test("infrastructure failures stay distinct and explicit disposal also releases the retry key", async () => {
  const local = engine(() => Promise.reject(new Error("fixture unavailable")));
  const run = await local.submit(identity, input);
  assert.equal(run.status, "accepted");
  const result = await local.read(identity, run.runId);
  assert.equal(result.result.outcome, "infrastructure-error");
  assert.equal(result.steps[0]?.status, "error");
  await assert.rejects(
    local.dispose({ ...identity, projectId: "other" }, run.runId),
  );
  await local.dispose(identity, run.runId);
  await assert.rejects(local.read(identity, run.runId));
  const fresh = await local.submit(identity, input);
  assert.equal(fresh.status, "accepted");
  assert.notEqual(fresh.runId, run.runId);
});

test("disposing a cancelled run holds its retry key until the fixture actually settles", async () => {
  let calls = 0;
  const events = new EventEmitter();
  const started = once(events, "started");
  const release = once(events, "release");
  const local = engine(async () => {
    calls++;
    events.emit("started");
    await release;
    return { status: 200, body: {} };
  });
  const run = await local.submit(identity, input);
  assert.equal(run.status, "accepted");
  await started;
  local.cancel(identity, run.runId);
  assert.equal(
    (await local.read(identity, run.runId)).result.outcome,
    "cancelled",
  );
  const disposal = local.dispose(identity, run.runId);
  try {
    await new Promise((resolve) => setImmediate(resolve));
    assert.deepEqual(await local.submit(identity, input), {
      status: "duplicate",
      runId: run.runId,
    });
    assert.equal(calls, 1);
  } finally {
    events.emit("release");
    await disposal;
  }
  const next = await local.submit(identity, input);
  assert.equal(next.status, "accepted");
  assert.notEqual(next.runId, run.runId);
  await local.dispose(identity, next.runId);
  assert.equal(calls, 2);
});
