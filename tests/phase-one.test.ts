// Test classification: unit
// Review status: Not Reviewed
// Evidence: synthetic
// Scope: Phase 1 completeness, export and failure semantics.
import assert from "node:assert/strict";
import { it } from "node:test";
import { CaseReport, finishPhaseOne } from "../src/e2e/phase-one.js";

const id = "API-READ-001";
const plan = { read: [id] } as const;

it("exports complete coverage once", async () => {
  const report = new CaseReport("local");
  report.record(id, "passed", 2);
  let calls = 0;
  await finishPhaseOne(report, plan, (payload) => {
    calls++;
    assert.deepEqual(payload, {
      profile: "local",
      passed: true,
      coverage: [
        {
          operationId: "read",
          caseIds: [id],
          passed: 1,
          failed: 0,
          missing: [],
        },
      ],
      results: [{ caseId: id, status: "passed", durationMs: 2 }],
    });
    return Promise.resolve();
  });
  assert.equal(calls, 1);
});

it("exports failures and missing cases without assertion text before rejecting", async () => {
  const report = new CaseReport("local");
  report.record(id, "failed", 3, "private");
  let calls = 0;
  await assert.rejects(
    finishPhaseOne(report, { read: [id, "API-READ-002"] }, (payload) => {
      calls++;
      assert.equal(payload.passed, false);
      assert.deepEqual(payload.coverage, [
        {
          operationId: "read",
          caseIds: [id, "API-READ-002"],
          passed: 0,
          failed: 1,
          missing: ["API-READ-002"],
        },
      ]);
      assert.equal(JSON.stringify(payload).includes("private"), false);
      return Promise.resolve();
    }),
    /incomplete/,
  );
  assert.equal(calls, 1);
});

it("rejects empty, duplicated and unplanned coverage and propagates export failures", async () => {
  const report = new CaseReport("local");
  const sink = () => Promise.resolve();
  await assert.rejects(finishPhaseOne(report, {}, sink), /incomplete/);
  await assert.rejects(finishPhaseOne(report, { " ": [id] }, sink), /Empty/);
  await assert.rejects(
    finishPhaseOne(report, { read: [id, id] }, sink),
    /Duplicate/,
  );
  report.record(id, "passed", 1);
  await assert.rejects(
    finishPhaseOne(report, plan, () => Promise.reject(new Error("offline"))),
    /offline/,
  );
  report.record("API-READ-002", "passed", 1);
  await assert.rejects(finishPhaseOne(report, plan, sink), /incomplete/);
});
