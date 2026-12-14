// Test classification: integration
// Review status: Not Reviewed
// Evidence: synthetic
// Scope: Offline API contracts with owned fixtures and simulated host ports only.
import { it, expect, vi } from "vitest";

import { readFileSync } from "node:fs";
import { createMonitor } from "../../src/workflows/monitor.js";
import {
  createAnchorHistory,
  inferAnchor,
} from "../../src/workflows/anchor.js";
import { comparePerformance } from "../../src/workflows/baseline.js";
import { buildInventory } from "../../src/versioning/inventory.js";
import { reviewQueue } from "../../src/suggestions/reconcile.js";
import { generateSuggestions } from "../../src/suggestions/generate.js";
import { sha256 } from "../../src/versioning/hash.js";
import { spec } from "../fixtures/version-spec.js";
const read = (file: string) => readFileSync(file, "utf8");
const contract = read("contracts/synthetic-api.openapi.json");
const inventory = buildInventory(
  JSON.parse(contract) as Record<string, unknown>,
);
it("BPSRUN-50/53 maps the mock journey and gates comparable revisions only", () => {
  expect(inventory.operations).toContainEqual(
    expect.objectContaining({
      id: "getWidget",
      path: "/widgets/{widgetId}",
      method: "GET",
    }),
  );
  const previous = {
    profile: "direct-mock",
    workload: sha256(read("performance/config/profiles.json")),
    infrastructure: "loopback",
    contract: sha256(contract),
    testRevision: sha256(read("performance/workload.js")),
    serviceRevision: sha256(read("performance/run.ts")),
    requests: 20,
    durationMs: 10000,
    p95Ms: 100,
    errors: 0,
    checksFailed: 0,
    settled: true,
  };
  const policy = { maxP95Ms: 500, maxErrorRate: 0, minRps: 1 };
  const gate = (patch: Partial<typeof previous>) =>
    comparePerformance(previous, { ...previous, ...patch }, policy).state;
  expect(gate({})).toBe("passed");
  expect(gate({ checksFailed: 1 })).toBe("failed");
  expect(gate({ errors: 1 })).toBe("failed");
  expect(gate({ p95Ms: 501 })).toBe("failed");
  expect(gate({ testRevision: "different" })).toBe("incomparable");
  expect(gate({ contract: "other" })).toBe("incomparable");
});
it("BPSRUN-56 restores reviewed arrays and optional fields without sample values", () => {
  const draft = inferAnchor({
    approved: true,
    status: 200,
    source: "getWidget",
    body: { title: "private", counts: [1, 2] },
  });
  const history = createAnchorHistory();
  history.approve({
    ...draft,
    fields: {
      ...draft.fields,
      title: { type: "string", array: false, optional: true },
    },
  });
  const saved = JSON.stringify(history.checkpoint());
  expect(saved).not.toContain("private");
  const restored = createAnchorHistory(JSON.parse(saved));
  expect(restored.check(1, { counts: [] }).passed).toBe(true);
  expect(restored.check(1, { counts: [1, "private"] }).drift).toEqual([
    "counts",
  ]);
  expect(restored.check(1, { counts: [1], title: 2 }).drift).toEqual(["title"]);
  expect(restored.check(1, { counts: [1], private: true }).unexpected).toBe(
    true,
  );
  expect(() => restored.approve({ ...draft, fields: {} })).toThrow();
});
it("BPSRUN-58/60 resumes a missed occurrence, retries in order and stops on revocation", async () => {
  const routing = {
    customerId: "a",
    projectId: "b",
    monitorId: "monitor",
    destinationId: "ops",
  };
  const plan = {
    routing,
    interval: 5,
    threshold: 1,
    recovery: 1,
    revision: 1,
    settingsHash: "a".repeat(64),
    destination: "teams",
  } as const;
  let allowed = true,
    outage = true;
  const sent: string[] = [];
  const run = vi.fn(() =>
    Promise.resolve(outage ? ("fail" as const) : ("pass" as const)),
  );
  const ports = {
    permitted: () => allowed,
    run,
    canNotify: () => true,
    send: (_d: string, event: string, slot: number) => {
      if (outage) return Promise.reject(new Error("private"));
      sent.push(event + String(slot));
      return Promise.resolve();
    },
  };
  const first = createMonitor(plan, ports);
  first.enable();
  await first.tick(0);
  const stored = first.checkpoint();
  expect(JSON.stringify(stored)).not.toContain("private");
  expect(() =>
    createMonitor(
      { ...plan, routing: { ...routing, projectId: "other" } },
      ports,
      stored,
    ),
  ).toThrow();
  expect(() =>
    createMonitor({ ...plan, routing: undefined }, ports, stored),
  ).toThrow("Scoped monitor required");
  outage = false;
  const next = createMonitor(plan, ports, structuredClone(stored));
  await next.tick(300000);
  await next.tick(300000);
  expect(sent).toEqual(["incident0", "recovery1"]);
  expect(run).toHaveBeenCalledTimes(2);
  allowed = false;
  expect((await next.tick(600000))?.status).toBe("blocked");
  allowed = true;
  const pending = next.tick(900000);
  next.pause();
  expect((await pending)?.status).toBe("cancelled");
  expect(next.checkpoint().history.map((row) => row.slot)).toEqual([
    0, 1, 2, 3,
  ]);
  expect(next.checkpoint().plan.routing).toEqual(routing);
});
it("BPSRUN-66 round trips edited proposals without reviving stale or rejected decisions", () => {
  const tcm = reviewQueue();
  const proposals = generateSuggestions(inventory.operations, {
    specHash: sha256(contract),
    specVersion: 1,
  });
  const candidate = proposals.find((s) => s.kind === "status");
  if (!candidate) throw new Error();
  const id = candidate.suggestionId;
  const forged = { ...candidate, review: { status: "approved" } };
  expect(() => tcm.sync([forged])).toThrow();
  expect(tcm.sync([candidate, candidate])).toHaveLength(1);
  expect(() => {
    tcm.decide(id, 1, "old", "approved", "edited");
  }).toThrow();
  tcm.decide(id, 1, candidate.contentHash, "rejected", "reviewed");
  tcm.sync([candidate]);
  expect(tcm.reviewed(1)).toHaveLength(0);
  tcm.decide(id, 1, candidate.contentHash, "approved", "reviewed");
  expect(tcm.reviewed(1)[0]?.edit?.assertion).toBe("reviewed");
  expect(tcm.sync([{ ...candidate, specVersion: 2 }])[0]).toMatchObject({
    edit: { assertion: "reviewed" },
    review: { status: "stale" },
  });
  expect(tcm.reviewed(2)).toHaveLength(0);
  expect(() => tcm.sync([candidate])).toThrow();
  tcm.decide(id, 2, candidate.contentHash, "approved", "new review");
  expect(tcm.reviewed(2)).toHaveLength(1);
  expect(() => tcm.sync([])).toThrow();
  const empty = { specVersion: 3, specHash: sha256(spec({ paths: {} })) };
  expect(tcm.sync([], empty)).toEqual([]);
  expect(tcm.reviewed(2)).toEqual([]);
  expect(tcm.reviewed(3)).toEqual([]);
  expect(() => tcm.sync([{ ...candidate, specVersion: 2 }])).toThrow();
});
it("BPSRUN-67 isolates failed uploads, scoped deletion and immutable revision numbers", async () => {
  const modulePath = "../../dist/src/versioning/version-store.js";
  const { OpenApiVersionStore } = (await import(
    modulePath
  )) as typeof import("../../src/versioning/version-store.js");
  const store = new OpenApiVersionStore({
    maxBytes: 4096,
    maxDepth: 30,
    maxNodes: 2000,
    maxReferences: 20,
    timeoutMs: 10000,
    workerHeapMb: 64,
    workerStackMb: 4,
    allowedOpenApiVersions: ["3.0.3"],
  });
  const a = { tenantId: "a", applicationId: "app" },
    b = { ...a, tenantId: "b" };
  const upload = (source: string, scope = a) =>
    store.import(scope, {
      filename: "api.json",
      importer: "fixture",
      source,
      format: "json",
      now: new Date(0),
    });
  expect((await upload(spec())).status).toBe("created");
  expect((await upload(spec(), b)).status).toBe("created");
  for (const bad of ["{", "x".repeat(4097)])
    expect((await upload(bad)).status).toBe("rejected");
  expect(store.list(a)).toHaveLength(1);
  await upload(spec({ paths: {} }));
  expect(store.diff(a, 1, 2)?.removed).toEqual(["getWidget"]);
  expect(store.delete(a, 1)).toBe(true);
  expect(store.get(a, 1)).toBeUndefined();
  expect(store.get(b, 1)).toBeDefined();
  await upload(spec());
  expect(store.list(a).map((v) => v.versionNumber)).toEqual([2, 3]);
  const c = { ...a, tenantId: "concurrent" };
  const empty = spec({ paths: {} });
  const concurrent = await Promise.all([
    upload(spec(), c),
    upload(empty, c),
    upload(spec(), c),
  ]);
  expect(concurrent.map((r) => r.status).sort()).toEqual([
    "created",
    "created",
    "unchanged",
  ]);
  expect(store.list(c).map((r) => r.versionNumber)).toEqual([1, 2]);
  expect(new Set(store.list(c).map((r) => r.originalHash))).toEqual(
    new Set([sha256(spec()), sha256(empty)]),
  );
}, 30000);
it.each(["run", "send"])(
  "BPSRUN-58/60 bounds an uncooperative %s and preserves a retryable checkpoint",
  async (stalled) => {
    vi.useFakeTimers();
    try {
      const routing = {
        customerId: "tenant",
        projectId: "app",
        monitorId: "health",
        destinationId: "alerts",
      };
      const plan = {
        routing,
        interval: 5,
        threshold: 1,
        recovery: 1,
        revision: 1,
        settingsHash: "a".repeat(64),
        destination: "teams",
      } as const;
      let pending = true;
      const signals: AbortSignal[] = [];
      const hang = new Promise<never>(() => {
        /* Never observes cancellation. */
      });
      const sent: string[] = [];
      const monitor = createMonitor(plan, {
        permitted: () => true,
        canNotify: () => true,
        run: (_plan, signal) => {
          signals.push(signal);
          if (pending && stalled === "run") return hang;
          return Promise.resolve(pending ? "fail" : "pass");
        },
        send: (_destination, event, slot, _routing, signal) => {
          signals.push(signal);
          if (pending) return hang;
          sent.push(event + String(slot));
          return Promise.resolve();
        },
      });
      monitor.enable();
      const tick = monitor.tick(0);
      await vi.advanceTimersByTimeAsync(59999);
      expect(monitor.history()).toHaveLength(0);
      await vi.advanceTimersByTimeAsync(1);
      expect(await tick).toMatchObject(
        stalled === "run"
          ? { status: "cancelled" }
          : { status: "fail", delivery: "failed" },
      );
      expect(signals.at(-1)?.aborted).toBe(true);
      expect(monitor.checkpoint().pending).toHaveLength(
        stalled === "send" ? 1 : 0,
      );
      pending = false;
      expect((await monitor.tick(300000))?.status).toBe("pass");
      expect(sent).toEqual(
        stalled === "send" ? ["incident0", "recovery1"] : [],
      );
      expect(monitor.checkpoint().pending).toEqual([]);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  },
);
