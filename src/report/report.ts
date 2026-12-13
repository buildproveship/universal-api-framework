// Local machine-readable and readable run report (RRDAPI-4). Only a scenario that passed counts as passed; blocked,
// skipped, cancelled and errored scenarios keep a visible reason. Evidence is redacted by allowlist before it enters
// the report, unsafe evidence is withheld and disclosed, and provenance identifies what was tested without secrets.
// Nothing here uploads anything: sending evidence anywhere is a separate, opt-in step.
import { looksSecret } from "../redaction.js";
import { redactBody, redactHeaders, redactUrl } from "./redact.js";
import type { RedactedBody } from "./redact.js";

type Status =
  "passed" | "failed" | "blocked" | "skipped" | "cancelled" | "error";
const STATUSES: readonly Status[] = [
  "passed",
  "failed",
  "blocked",
  "skipped",
  "cancelled",
  "error",
];
const ENVIRONMENT_REF = /^[\w.:-]{1,128}$/;
const WITHHELD = "[withheld]";

interface Provenance {
  readonly runId: string;
  readonly attemptId: string;
  readonly specVersion: number;
  readonly specHash: string;
  readonly caseRefs: readonly { caseId: string; revision: number }[];
  readonly artifactHash: string;
  readonly generator: string;
  readonly runtime: string;
  /** A reference to the approved environment snapshot, never its address or credentials. */
  readonly environmentRef: string;
  readonly contractVersion: string;
}

interface ScenarioInput {
  readonly scenario: string;
  readonly status: Status;
  readonly failedStep?: string;
  readonly expected?: string;
  readonly actual?: string;
  readonly reason?: string;
  readonly evidence?: {
    readonly requestHeaders?: Record<string, string>;
    readonly url?: string;
    readonly responseBody?: string;
  };
}

export interface ReportInput {
  provenance: Provenance;
  results: ScenarioInput[];
  selectedAssertions: readonly string[];
  omittedAssertions: readonly { id: string; reason: string }[];
  /** Body fields whose values may appear in the report. Everything else is redacted. */
  allowedBodyFields: readonly string[];
}

interface ScenarioResult {
  readonly scenario: string;
  readonly status: Status;
  readonly failedStep?: string;
  readonly expected?: string;
  readonly actual?: string;
  readonly reason?: string;
  readonly evidence?: {
    readonly requestHeaders: Record<string, string>;
    readonly url: string;
    readonly responseBody: RedactedBody;
  };
}

export interface RunReport {
  readonly provenance: Provenance;
  readonly coverage: string;
  readonly summary: Record<Status, number> & { total: number };
  readonly results: readonly ScenarioResult[];
  readonly selectedAssertions: readonly string[];
  readonly omittedAssertions: readonly { id: string; reason: string }[];
  readonly withheldEvidence: readonly { scenario: string; reason: string }[];
}

const safeText = (text: string | undefined): string | undefined =>
  text === undefined ? undefined : looksSecret(text) ? WITHHELD : text;

function optional<K extends string>(
  key: K,
  value: string | undefined,
): Partial<Record<K, string>> {
  return value === undefined
    ? {}
    : ({ [key]: value } as Partial<Record<K, string>>);
}

export function buildRunReport(input: ReportInput): RunReport {
  if (!ENVIRONMENT_REF.test(input.provenance.environmentRef)) {
    throw new TypeError(
      "Invalid environment reference: use a reference id, not an address or credentials.",
    );
  }
  const withheldEvidence: { scenario: string; reason: string }[] = [];
  const summary = {
    total: input.results.length,
    ...Object.fromEntries(STATUSES.map((s) => [s, 0])),
  } as RunReport["summary"];

  const results = input.results.map((r): ScenarioResult => {
    if (r.status !== "passed" && r.status !== "failed" && !r.reason) {
      throw new TypeError(
        `Scenario ${r.scenario} is ${r.status} and needs a reason.`,
      );
    }
    summary[r.status] += 1;
    let evidence: ScenarioResult["evidence"];
    if (r.evidence) {
      const responseBody = redactBody(
        r.evidence.responseBody ?? "{}",
        input.allowedBodyFields,
      );
      if (responseBody.status === "withheld") {
        withheldEvidence.push({
          scenario: r.scenario,
          reason: responseBody.reason,
        });
      }
      evidence = {
        requestHeaders: redactHeaders(r.evidence.requestHeaders ?? {}),
        url: r.evidence.url ? redactUrl(r.evidence.url) : "",
        responseBody,
      };
    }
    return {
      scenario: r.scenario,
      status: r.status,
      ...optional("failedStep", safeText(r.failedStep)),
      ...optional("expected", safeText(r.expected)),
      ...optional("actual", safeText(r.actual)),
      ...optional("reason", safeText(r.reason)),
      ...(evidence ? { evidence } : {}),
    };
  });

  return {
    provenance: input.provenance,
    coverage: "contract (not reviewed business-workflow coverage)",
    summary,
    results,
    selectedAssertions: input.selectedAssertions,
    omittedAssertions: input.omittedAssertions,
    withheldEvidence,
  };
}

export function renderReport(report: RunReport): string {
  const s = report.summary;
  const lines = [
    `Run ${report.provenance.runId} attempt ${report.provenance.attemptId}`,
    `Spec version ${String(report.provenance.specVersion)} (${report.provenance.specHash})`,
    `Environment ${report.provenance.environmentRef}; coverage: ${report.coverage}`,
    `${String(s.passed)} passed, ${String(s.failed)} failed, ${String(s.blocked)} blocked, ${String(s.skipped)} skipped, ${String(s.cancelled)} cancelled, ${String(s.error)} error`,
    "",
    ...report.results.map(
      (r) =>
        `${r.scenario} | ${r.status}${r.failedStep ? ` | step: ${r.failedStep}` : ""}${r.expected ? ` | expected: ${r.expected}` : ""}${r.actual ? ` | actual: ${r.actual}` : ""}${r.reason ? ` | ${r.reason}` : ""}`,
    ),
  ];
  if (report.omittedAssertions.length > 0) {
    lines.push("", "Omitted assertions:");
    lines.push(
      ...report.omittedAssertions.map((o) => `- ${o.id}: ${o.reason}`),
    );
  }
  if (report.withheldEvidence.length > 0) {
    lines.push("", "Evidence withheld (not safe to show):");
    lines.push(
      ...report.withheldEvidence.map((w) => `- ${w.scenario}: ${w.reason}`),
    );
  }
  return `${lines.join("\n")}\n`;
}
