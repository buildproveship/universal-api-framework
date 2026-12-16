// Test classification: integration
// Review status: Not Reviewed
// Evidence: synthetic
// Scope: Phase 1 completeness, export and failure semantics and the real subprocess results-directory guard.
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

import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

it("invalidates stale reports before generation and refuses redirected output", (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "api-results-"));
  t.after(() => {
    rmSync(cwd, { recursive: true, force: true });
  });
  const clear = () =>
    execFileSync(process.execPath, [resolve("scripts/clear-phase-one.mjs")], {
      cwd,
      stdio: "pipe",
    });
  clear();
  const dir = join(cwd, ".e2e-results");
  mkdirSync(dir);
  const file = join(dir, "report.json");
  writeFileSync(file, '{"passed":true}');
  clear();
  assert.equal(existsSync(file), false);
  rmSync(dir, { recursive: true });
  symlinkSync(cwd, dir, "dir");
  assert.throws(clear, /Unsafe results directory/);
});
