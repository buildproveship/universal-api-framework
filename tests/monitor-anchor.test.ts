// Test classification: integration
// Review status: Not Reviewed
// Evidence: synthetic
// Scope: in-memory occurrences, notifications and reviewed schema snapshots without provider calls.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createMonitor } from "../src/workflows/monitor.js";
import { inferAnchor, createAnchorHistory } from "../src/workflows/anchor.js";
const plan = {
  interval: 5,
  threshold: 2,
  recovery: 1,
  revision: 1,
  settingsHash: "a".repeat(64),
  destination: "teams",
} as const;
test("deduplicates incidents and retries, preserves delivery failures and approval gaps", async () => {
  const sent: string[] = [];
  let allowed = true,
    passing = false;
  const monitor = createMonitor(plan, {
    permitted: () => allowed,
    canNotify: () => true,
    run: () => Promise.resolve(passing ? "pass" : "fail"),
    send: (_d, event) => {
      sent.push(event);
      return sent.length === 1
        ? Promise.reject(new Error())
        : Promise.resolve();
    },
  });
  monitor.enable();
  const tick = (slot: number) => monitor.tick(slot * 300000);
  await tick(1);
  assert.equal((await tick(2))?.delivery, "failed");
  await tick(3);
  await tick(3);
  passing = true;
  assert.equal((await tick(4))?.delivery, "delivered");
  allowed = false;
  assert.equal((await tick(6))?.status, "blocked");
  assert.deepEqual(sent, ["incident", "incident", "recovery"]);
  assert.deepEqual(
    monitor.history().map((o) => o.status),
    ["fail", "fail", "fail", "pass", "unknown", "blocked"],
  );
  monitor.pause();
  assert.equal(await tick(7), undefined);
  assert.throws(() => {
    monitor.enable();
  });
});
test("overlapping occurrence cannot launch and pause aborts in-flight work", async () => {
  const monitor = createMonitor(plan, {
    permitted: () => true,
    canNotify: () => false,
    run: (_p, signal) =>
      new Promise((resolve) => {
        signal.addEventListener("abort", () => {
          resolve("unknown");
        });
      }),
    send: () => Promise.resolve(),
  });
  monitor.enable();
  const first = monitor.tick(0);
  assert.equal((await monitor.tick(300000))?.status, "overlap");
  monitor.pause();
  assert.equal((await first)?.status, "cancelled");
});
test("schema inference never saves values and later edits cannot change earlier checks", () => {
  const sample = {
    approved: true,
    status: 200,
    source: "fixture",
    body: { name: "private", ids: [1, 2] },
  };
  const draft = inferAnchor(sample);
  assert.doesNotMatch(JSON.stringify(draft), /private/);
  const history = createAnchorHistory();
  const one = history.approve(draft);
  assert.ok(draft.fields.name);
  draft.fields.name.optional = true;
  draft.extras = true;
  const two = history.approve(draft);
  assert.deepEqual(history.check(one, { ids: [true] }).drift, ["name", "ids"]);
  assert.equal(history.check(two, { ids: [3], extra: "hidden" }).passed, true);
  assert.equal(history.check(one, { ...sample.body, extra: 1 }).passed, false);
  assert.throws(() => inferAnchor({ ...sample, approved: false }));
  assert.throws(() => inferAnchor({ ...sample, body: { token: "hidden" } }));
});

test("delayed incident and recovery retain original occurrence IDs and delivery order", async () => {
  const events: string[] = [];
  let available = false,
    healthy = false;
  const monitor = createMonitor(
    { ...plan, threshold: 1 },
    {
      permitted: () => true,
      canNotify: () => available,
      run: () => Promise.resolve(healthy ? "pass" : "fail"),
      send: (_destination, event, slot) => {
        events.push(event + String(slot));
        return events.length === 2
          ? Promise.reject(new Error())
          : Promise.resolve();
      },
    },
  );
  monitor.enable();
  await monitor.tick(0);
  healthy = true;
  await monitor.tick(300000);
  assert.deepEqual(events, []);
  available = true;
  await monitor.tick(600000);
  await monitor.tick(900000);
  assert.deepEqual(events, ["incident0", "recovery1", "recovery1"]);
});
test("BPSRUN-148 late run and send rejections after pause cannot change the recorded result", async () => {
  for (const phase of ["run", "send"]) {
    let rejectWork: (reason: Error) => void = () => assert.fail("no operation");
    let notify: (signal: AbortSignal) => void = () =>
      assert.fail("missing listener");
    const started = new Promise<AbortSignal>((resolve) => {
      notify = resolve;
    });
    function wait(signal: AbortSignal) {
      notify(signal);
      return new Promise<never>((_resolve, reject) => {
        rejectWork = reject;
      });
    }
    const monitor = createMonitor(
      { ...plan, threshold: 1 },
      {
        permitted: () => true,
        canNotify: () => true,
        run: (_plan, signal) =>
          phase === "run" ? wait(signal) : Promise.resolve("fail"),
        send: (_dest, _event, _slot, _routing, signal) => wait(signal),
      },
    );
    monitor.enable();
    const tick = monitor.tick(300000);
    const signal = await started;
    monitor.pause();
    assert.ok(signal.aborted);
    const row = await tick;
    if (phase === "run") assert.equal(row?.status, "cancelled");
    else assert.equal(row?.delivery, "failed");
    const snapshot = structuredClone(monitor.history());
    rejectWork(new Error("late failure"));
    await new Promise((resolve) => setImmediate(resolve));
    assert.deepEqual(monitor.history(), snapshot);
  }
});
