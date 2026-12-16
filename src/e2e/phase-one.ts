import type { CaseReport, CaseResult } from "./case-report.js";
export { CaseReport } from "./case-report.js";
export { defineCase } from "./define-case.js";
export { resolveProfile, type Profile } from "./profiles.js";
export { createProfileFetch } from "./profile-fetch.js";

export type CoveragePlan<Operation extends string> = Readonly<
  Record<Operation, readonly [string, ...string[]]>
>;

export interface PhaseOneReport {
  readonly profile: string;
  readonly passed: boolean;
  readonly results: readonly Omit<CaseResult, "message">[];
  readonly coverage: readonly {
    operationId: string;
    caseIds: readonly string[];
    passed: number;
    failed: number;
    missing: readonly string[];
  }[];
}

export type TestManagementSink = (report: PhaseOneReport) => Promise<void>;

/** Deliver even a failed run, then fail the gate. Never export raw assertion details. */
export async function finishPhaseOne(
  report: CaseReport,
  plan: CoveragePlan<string>,
  publish: TestManagementSink,
): Promise<void> {
  const { profile, results } = report.toJSON();
  const outcomes = new Map(
    results.map(({ caseId, status }) => [caseId, status]),
  );
  const planned = new Set<string>();
  const coverage = Object.entries(plan).map(([operationId, ids]) => {
    if (!operationId.trim() || !ids.length)
      throw new Error("Empty operation or case list");
    let passed = 0;
    let failed = 0;
    const missing: string[] = [];
    for (const id of ids) {
      if (planned.has(id)) throw new Error("Duplicate planned case");
      planned.add(id);
      const status = outcomes.get(id);
      if (status === "passed") passed++;
      else if (status === "failed") failed++;
      else missing.push(id);
    }
    return { operationId, caseIds: ids, passed, failed, missing };
  });
  const passed =
    coverage.length > 0 &&
    results.every(({ caseId }) => planned.has(caseId)) &&
    coverage.every((row) => !row.failed && !row.missing.length);
  await publish({
    profile,
    passed,
    coverage,
    results: results.map(({ caseId, status, durationMs }) => ({
      caseId,
      status,
      durationMs,
    })),
  });
  if (!passed) throw new Error("Phase 1 API coverage failed or incomplete");
}
