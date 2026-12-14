// Test classification: integration
// Review status: Not Reviewed
// Evidence: synthetic
// Scope: Offline API contracts with owned fixtures and simulated host ports only.
import { it, expect, vi } from "vitest";

import { createArchive } from "../../src/report/archive.js";
import {
  createLocalEngine,
  createRunSupervisor,
} from "../../src/workflows/engine.js";
import {
  createEditor,
  type LocalFixture,
} from "../../src/workflows/journey.js";
import {
  featureText,
  readFeature,
  simulateFeature,
} from "../../src/workflows/feature.js";
import { prepareRunSettings } from "../../src/run-settings/index.js";
import { campaign } from "../../src/workflows/campaign.js";
const scope = { customerId: "one", projectId: "app" };
const identity = {
  ...scope,
  expiresAt: Date.now() + 60000,
  permissions: ["run", "read", "cancel"],
} as const;
const origin = "http://127.0.0.1:4010";
const settings = {
  scope,
  environment: "nonproduction",
  customerExecutionApproved: true,
  destinations: [{ origin, methods: ["GET", "POST"] }],
  credentialRefs: [],
  dataRefs: [],
  explicitScopes: [],
  limits: { timeoutMs: 1000, maxConcurrency: 1, maxRequestsPerSecond: 100 },
  bindings: [
    {
      caseId: "widgets",
      caseRevision: 1,
      recipeId: "recipe",
      recipeRevision: 1,
      dataRevision: 1,
    },
  ],
} as const;
const submission = {
  suite: "widgets",
  revision: 1,
  retryKey: "key",
  version: 1,
};
const step = {
  id: "select",
  method: "GET",
  path: "/widgets",
  maxMs: 500,
  status: 200,
};
const journey = { revision: 1, steps: [step, { ...step, id: "confirm" }] };
const bindings = { validate: () => Promise.resolve("current" as const) };
function supervisor(fixture: LocalFixture, timeoutMs = 1000) {
  const shared = createRunSupervisor();
  expect(Object.isFrozen(shared)).toBe(true);
  expect(shared).not.toHaveProperty("runs");
  expect(shared).not.toHaveProperty("registry");
  expect(() =>
    createLocalEngine(() => undefined, bindings, { ...shared }),
  ).toThrow("Unknown supervisor");
  return () =>
    createLocalEngine(
      () => ({
        origin,
        fixture,
        journey,
        settings: { ...settings, limits: { ...settings.limits, timeoutMs } },
      }),
      bindings,
      shared,
    );
}
it("BPSRUN-48 accepts only the exact upload and purges at expiry", () => {
  let now = 0;
  const rows = new Map<string, string>();
  const open = () => createArchive(rows, 100, () => now);
  const key = {
    ...scope,
    runId: "run",
    scenario: "case",
    snapshot: "a".repeat(64),
  };
  const result = {
    ...key,
    version: 1,
    status: "failed",
    body: "private",
    headers: { cookie: "private" },
  };
  for (const field of Object.keys(key))
    expect(() => {
      open().upload(key, {
        ...result,
        [field]: field === "snapshot" ? "b".repeat(64) : "other",
      });
    }).toThrow();
  open().upload(key, result);
  expect([...rows.values()].join()).not.toContain("private");
  expect(open().read(key)).toEqual({ ...key, version: 1, status: "failed" });
  expect(open().read({ ...key, projectId: "other" })).toBeUndefined();
  now = 100;
  expect(open().read(key)).toBeUndefined();
  expect(rows.size).toBe(0);
});
it.each(["cancel", "timeout"])(
  "BPSRUN-49 survives worker restart and retains %s until cleanup",
  async (mode) => {
    let finish: () => void = () => {
      throw new Error("Fixture never started");
    };
    const fixture = vi.fn(
      () =>
        new Promise<{ status: number; body: null }>((resolve) => {
          finish = () => {
            resolve({ status: 200, body: null });
          };
        }),
    );
    const worker = supervisor(fixture, mode === "timeout" ? 40 : 1000);
    const ticket = await worker().submit(identity, submission);
    if (ticket.status !== "accepted") throw new Error();
    const { runId } = ticket;
    const other = worker();
    if (mode === "cancel") other.cancel(identity, runId);
    expect((await other.read(identity, runId)).exitCode).toBe(
      mode === "cancel" ? 3 : 4,
    );
    const cleanup = other.dispose(identity, runId);
    expect(await worker().submit(identity, submission)).toEqual({
      status: "duplicate",
      runId,
    });
    expect(fixture).toHaveBeenCalledTimes(1);
    finish();
    await cleanup;
    await expect(other.read(identity, runId)).rejects.toThrow();
  },
);
it("BPSRUN-52 rejects wrong versions and identities and recovers after lost portal acknowledgement", async () => {
  const fixture = vi.fn(() => Promise.resolve({ status: 200, body: {} }));
  const worker = supervisor(fixture);
  const portal = worker();
  await expect(
    portal.submit({ ...identity, expiresAt: 0 }, submission),
  ).rejects.toThrow();
  await expect(
    portal.submit(identity, { ...submission, version: 2 }),
  ).rejects.toThrow();
  const ticket = await portal.submit(identity, submission);
  if (ticket.status !== "accepted") throw new Error();
  const { runId } = ticket;
  expect(() => {
    portal.cancel({ ...identity, projectId: "two" }, runId);
  }).toThrow();
  await expect(
    portal.read({ ...identity, customerId: "two" }, runId),
  ).rejects.toThrow();
  const direct = worker();
  expect(await direct.submit(identity, submission)).toEqual({
    status: "duplicate",
    runId,
  });
  expect(await direct.read(identity, runId)).toEqual(
    await portal.read(identity, runId),
  );
  expect(fixture).toHaveBeenCalledTimes(2);
});
it("BPSRUN-57 preserves the last safe edit and focuses invalid steps", () => {
  const editor = createEditor(journey);
  const source = editor.source().replace("/widgets", "/items");
  expect(editor.edit(source)).toBe(true);
  expect(editor.visual().steps[0]?.path).toBe("/items");
  expect(
    editor.edit({
      ...journey,
      steps: [
        step,
        { ...step, id: "other", expect: { field: "x", value: "${run()}" } },
      ],
    }),
  ).toBe(false);
  expect(editor.focus()).toBe(1);
  expect(editor.edit("export default execute();")).toBe(false);
  expect(editor.source()).toBe(source);
  expect(editor.navigate("ArrowUp")).toBe(0);
  expect(editor.navigate("ArrowDown")).toBe(1);
  expect(editor.navigate("End")).toBe(1);
  expect(editor.navigate("Home")).toBe(0);
});
it("BPSRUN-59 limits inert cases, suppresses response details and stops on cancellation", async () => {
  const config = {
    target: "in-memory",
    operation: "createWidget",
    approved: true,
    limit: 3,
  };
  const plan = campaign(config);
  expect(plan.plan.network).toBe(false);
  expect(() => campaign({ ...config, target: "production" })).toThrow();
  expect(() => campaign({ ...config, limit: 4 })).toThrow();
  const stop = new AbortController();
  const report = await plan.run(stop.signal, (v) =>
    Promise.resolve((v as { count: unknown }).count === -1 ? 422 : 503),
  );
  expect(report.results.map((r) => r.status)).toEqual([
    "expected-rejection",
    "service-failure",
    "service-failure",
  ]);
  const fixture = vi.fn(() => {
    stop.abort();
    return Promise.resolve(503);
  });
  expect((await plan.run(stop.signal, fixture)).outcome).toBe("cancelled");
  expect(fixture).toHaveBeenCalledTimes(1);
  const timed = await campaign({ ...config, timeoutMs: 10 }).run(
    new AbortController().signal,
    () =>
      new Promise<number>(() => {
        /* inert stalled fixture */
      }),
  );
  expect(timed.outcome).toBe("timed-out");
  expect(timed.results.map((r) => r.status)).toEqual([
    "unresolved",
    "not-run",
    "not-run",
  ]);
});
it("BPSRUN-64/65 scopes feature bindings, rejects stale prerequisites and releases after failure or cancellation", async () => {
  const flow = {
    scenario: "widgets",
    credential: "session",
    record: "widget",
    expected: true,
  };
  const text = featureText(flow);
  expect(readFeature(text)).toEqual(flow);
  expect(() => readFeature(text + "And call()")).toThrow();
  const ready = await prepareRunSettings(
    {
      ...settings,
      credentialRefs: [
        {
          name: "session",
          scope,
          source: { kind: "env", variable: "SESSION" },
        },
      ],
      dataRefs: [{ id: "widget", scope }],
    },
    { bindings },
  );
  if (!ready.ok) throw new Error();
  const control = new AbortController();
  const release = vi.fn(() => Promise.resolve());
  const simulate = vi.fn(() => Promise.resolve({ active: false }));
  const ports = {
    leaseVersion: 1,
    reviewVersion: 1,
    lease: {
      reserve: () =>
        Promise.resolve({ status: "reserved" as const, leaseId: "lease" }),
      release,
    },
    env: { SESSION: "private" },
    simulate,
  };
  const run = (
    overrides: Partial<Parameters<typeof simulateFeature>[3]> = {},
    target = origin,
    source = text,
  ) =>
    simulateFeature(
      source,
      ready.snapshot,
      target,
      { ...ports, ...overrides },
      control.signal,
    );
  for (const patch of [
    { leaseVersion: 2 },
    { reviewVersion: 2 },
    { env: {} },
    {
      lease: {
        reserve: () => Promise.resolve({ status: "expired" as const }),
        release,
      },
    },
  ])
    expect(await run(patch)).toBe("blocked");
  expect(await run({}, "http://127.0.0.1:9999")).toBe("blocked");
  for (const credential of ["unknown"])
    expect(await run({}, origin, featureText({ ...flow, credential }))).toBe(
      "blocked",
    );
  expect(
    await run({}, origin, featureText({ ...flow, scenario: "other" })),
  ).toBe("blocked");
  expect(simulate).not.toHaveBeenCalled();
  expect(
    await run({
      simulate: (request) => {
        expect(request.authorization).toBe("Bearer private");
        expect(request.leaseId).toBe("lease");
        return Promise.resolve({ active: true });
      },
    }),
  ).toBe("succeeded");
  expect(await run()).toBe("failed");
  expect(release).toHaveBeenCalledWith("lease", "failed");
  expect(
    await run({ simulate: () => Promise.reject(new Error("private")) }),
  ).toBe("error");
  expect(
    await run({
      simulate: () => {
        control.abort();
        return Promise.resolve({ active: true });
      },
    }),
  ).toBe("cancelled");
  expect(release).toHaveBeenLastCalledWith("lease", "cancelled");
});
