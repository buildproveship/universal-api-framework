// Test classification: integration
// Review status: Not Reviewed
// Evidence: synthetic
// Scope: typed loopback helper, pinned exports, change review and performance gates with no remote requests.
import { test } from "node:test";
import assert from "node:assert/strict";
import { localClient } from "../src/workflows/client.js";
import type { paths } from "../src/generated/synthetic-api/index.js";
import { startSyntheticApi } from "./fixtures/synthetic-api.js";
import { comparePerformance } from "../src/workflows/baseline.js";
import { reviewImpact } from "../src/suggestions/impact.js";
import { buildInventory } from "../src/versioning/inventory.js";
import { generateSuggestions } from "../src/suggestions/generate.js";
import { generateTypes } from "../src/codegen/client.js";
import { exportSdkBundle } from "../src/export/export-sdk.js";
import { spec } from "./fixtures/version-spec.js";

test("shared helper uses only approved numeric loopback reads", async (t) => {
  const api = await startSyntheticApi();
  t.after(() => api.close());
  const settings = {
    scope: { customerId: "local", projectId: "fixture" },
    hash: "a".repeat(64),
    environment: "nonproduction",
    customerExecutionApproved: true,
    destinations: [{ origin: api.origin, methods: ["GET"] }],
    bindings: [
      {
        caseId: "health",
        caseRevision: 1,
        recipeId: "local",
        recipeRevision: 1,
        dataRevision: 1,
      },
    ],
    limits: { maxRequestsPerSecond: 5, maxConcurrency: 1, timeoutMs: 1000 },
    explicitScopes: [],
    credentialRefs: [],
    dataRefs: [],
  } as const;
  const client = localClient<paths>(settings, api.origin);
  assert.equal((await client.GET("/health")).data?.status, "ok");
  await assert.rejects(
    client.GET("/health", { baseUrl: "https://example.invalid" }),
  );
  assert.throws(() => localClient<paths>(settings, "https://example.invalid"));
  const denied = localClient<paths>(
    { ...settings, destinations: [{ origin: api.origin, methods: ["HEAD"] }] },
    api.origin,
  );
  await assert.rejects(denied.GET("/health"), /refused/);
  await assert.rejects(
    client.GET("/health", { params: { header: { trace: "local" } } } as never),
    /Header/,
  );
  let active = 0,
    peak = 0;
  t.mock.method(globalThis, "fetch", async () => {
    active++;
    peak = Math.max(peak, active);
    await new Promise((resolve) => setTimeout(resolve, 25));
    active--;
    return Response.json({ status: "ok" });
  });
  const limited = localClient<paths>(
    { ...settings, limits: { ...settings.limits, maxRequestsPerSecond: 100 } },
    api.origin,
  );
  await Promise.all([limited.GET("/health"), limited.GET("/health")]);
  assert.equal(peak, 1);
  const first = limited.GET("/health");
  const controller = new AbortController();
  const queued = limited.GET("/health", { signal: controller.signal });
  controller.abort();
  await assert.rejects(queued, /cancelled/);
  await first;
  const slow = localClient<paths>(
    {
      ...settings,
      limits: { ...settings.limits, maxRequestsPerSecond: 1, timeoutMs: 100 },
    },
    api.origin,
  );
  await slow.GET("/health");
  await assert.rejects(slow.GET("/health"), /timed out/);
});
test("incompatible, incomplete and failing performance samples never pass", () => {
  const sample = {
    profile: "mock",
    workload: "smoke",
    infrastructure: "local",
    contract: "v1",
    serviceRevision: "a",
    testRevision: "b",
    requests: 10,
    durationMs: 1000,
    p95Ms: 30,
    errors: 0,
    checksFailed: 0,
    settled: true,
  };
  const gate = { maxP95Ms: 50, maxErrorRate: 0, minRps: 8 };
  const compare = (override: Partial<typeof sample>) =>
    comparePerformance(sample, { ...sample, ...override }, gate).state;
  assert.equal(compare({ serviceRevision: "c" }), "passed");
  assert.equal(compare({ settled: false }), "incomplete");
  assert.equal(compare({ workload: "different" }), "incomparable");
  for (const change of [
    { errors: 1 },
    { checksFailed: 1 },
    { p95Ms: 60 },
    { requests: 2 },
  ])
    assert.equal(compare(change), "failed");
});
test("changed operation invalidates related approvals without mutating history", () => {
  const before = buildInventory(
    JSON.parse(spec()) as Record<string, unknown>,
  ).operations;
  const prior = generateSuggestions(before, {
    specHash: "a",
    specVersion: 1,
  }).map((s) => ({ ...s, review: { status: "approved" as const } }));
  const next = before.map((op) => ({
    ...op,
    responses: { "200": '{"type":"number"}' },
  }));
  const result = reviewImpact(before, next, prior, 2, "b");
  assert.ok(result.affectedCases.length);
  assert.equal(
    result.suggestions.find((s) => s.kind === "status")?.review?.status,
    "stale",
  );
  assert.equal(prior[0]?.review.status, "approved");
});
test("generation rejects nonlocal references and mismatched pinned sources", async () => {
  await assert.rejects(
    generateTypes(
      JSON.stringify({
        openapi: "3.0.3",
        paths: {},
        components: { schemas: { item: { $ref: "https://example.invalid" } } },
      }),
    ),
    /local references/,
  );
  await assert.rejects(
    exportSdkBundle({
      specSource: spec(),
      specHash: "wrong",
      specVersion: "1.2.3",
      cases: [{ caseId: "case", revision: 1 }],
      outDir: "unused",
    }),
    /references/,
  );
});
