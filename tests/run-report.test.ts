// Test classification: unit
// Review status: Not Reviewed
// Evidence: synthetic
// Scope: allowlist redaction of evidence and the local machine-readable and readable run report built from synthetic scenario results; no upload, no Test Management ingestion, no scoped retrieval and no execution.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { redactBody, redactHeaders, redactUrl } from "../src/report/redact.js";
import { buildRunReport, renderReport } from "../src/report/report.js";
import type { ReportInput } from "../src/report/report.js";

const TOKEN = "sk_live_SYNTHETIC_TOKEN_1234567890";

describe("Given evidence redaction", () => {
  it("When headers are redacted, then only allowlisted headers keep their values", () => {
    const out = redactHeaders({
      "Content-Type": "application/json",
      Authorization: `Bearer ${TOKEN}`,
      Cookie: "session=abc",
      "X-Request-Id": "req-1",
    });

    assert.deepEqual(out, {
      "content-type": "application/json",
      authorization: "[redacted]",
      cookie: "[redacted]",
      "x-request-id": "req-1",
    });
  });

  it("When a URL carries credentials or query values, then origin and path stay and every query value and the userinfo are removed", () => {
    assert.equal(
      redactUrl(
        `https://user:${TOKEN}@api.example.test/widgets/1?token=${TOKEN}&page=2`,
      ),
      "https://api.example.test/widgets/1?token=%5Bredacted%5D&page=%5Bredacted%5D",
    );
  });

  it("When a JSON body is redacted, then only allowlisted fields keep their values", () => {
    const out = redactBody(
      JSON.stringify({ id: "w-1", name: "Ada", note: "x" }),
      ["id"],
    );

    assert.deepEqual(out, {
      status: "redacted",
      body: { id: "w-1", name: "[redacted]", note: "[redacted]" },
    });
  });

  it("When an allowlisted value still looks like a secret, then the whole body is withheld and says why", () => {
    const out = redactBody(JSON.stringify({ id: TOKEN }), ["id"]);

    assert.deepEqual(out, {
      status: "withheld",
      reason: "contains secret-like content",
    });
  });

  it("When a body is not JSON or is nested beyond the allowlist, then it is withheld, not guessed at", () => {
    assert.deepEqual(redactBody("plain text with secrets", []), {
      status: "withheld",
      reason: "body is not JSON",
    });
    const nested = redactBody(JSON.stringify({ a: { b: TOKEN } }), ["a"]);
    assert.equal(nested.status, "withheld");
  });

  it("When redaction output is serialised, then the secret never appears", () => {
    const text = JSON.stringify([
      redactHeaders({ Authorization: TOKEN }),
      redactUrl(`https://a.test/?k=${TOKEN}`),
      redactBody(JSON.stringify({ k: TOKEN }), []),
    ]);

    assert.ok(!text.includes(TOKEN));
  });
});

const input = (): ReportInput => ({
  provenance: {
    runId: "run-1",
    attemptId: "attempt-1",
    specVersion: 3,
    specHash: "a".repeat(64),
    caseRefs: [{ caseId: "API-WIDGET-001", revision: 2 }],
    artifactHash: "b".repeat(64),
    generator: "typescript-axios@7.28.0",
    runtime: "node@22",
    environmentRef: "env-dev-1",
    contractVersion: "1.0.0",
  },
  results: [
    { scenario: "API-WIDGET-001", status: "passed" },
    {
      scenario: "API-WIDGET-002",
      status: "failed",
      failedStep: "GET /widgets/1",
      expected: "HTTP 200",
      actual: "HTTP 500",
      evidence: {
        requestHeaders: {
          Authorization: `Bearer ${TOKEN}`,
          "Content-Type": "application/json",
        },
        url: `https://api.example.test/widgets/1?token=${TOKEN}`,
        responseBody: JSON.stringify({ id: TOKEN }),
      },
    },
    {
      scenario: "API-WIDGET-003",
      status: "blocked",
      reason: "no approved target",
    },
    {
      scenario: "API-WIDGET-004",
      status: "skipped",
      reason: "disabled until approved",
    },
    {
      scenario: "API-WIDGET-005",
      status: "cancelled",
      reason: "run timed out",
    },
    {
      scenario: "API-WIDGET-006",
      status: "error",
      reason: "target unreachable",
    },
  ],
  selectedAssertions: ["API-WIDGET-001", "API-WIDGET-002"],
  omittedAssertions: [
    { id: "API-WIDGET-007", reason: "callbacks are not generated" },
  ],
  allowedBodyFields: ["id"],
});

describe("Given scenario results", () => {
  it("When the report is built, then only passed scenarios count as passed and every other outcome keeps its reason", () => {
    const report = buildRunReport(input());

    assert.deepEqual(report.summary, {
      total: 6,
      passed: 1,
      failed: 1,
      blocked: 1,
      skipped: 1,
      cancelled: 1,
      error: 1,
    });
    for (const r of report.results.filter(
      (x) => x.status !== "passed" && x.status !== "failed",
    )) {
      assert.ok(r.reason);
    }
  });

  it("When a failure is read, then it shows scenario, failed step, expected and safe actual outcome", () => {
    const failed = buildRunReport(input()).results.find(
      (r) => r.status === "failed",
    );

    assert.ok(failed);
    assert.equal(failed.scenario, "API-WIDGET-002");
    assert.equal(failed.failedStep, "GET /widgets/1");
    assert.equal(failed.expected, "HTTP 200");
    assert.equal(failed.actual, "HTTP 500");
  });

  it("When provenance is read, then run, spec, cases, artifact, versions, environment reference and contract version are present", () => {
    const { provenance, coverage } = buildRunReport(input());

    assert.equal(provenance.runId, "run-1");
    assert.equal(provenance.specHash, "a".repeat(64));
    assert.equal(provenance.environmentRef, "env-dev-1");
    assert.equal(
      coverage,
      "contract (not reviewed business-workflow coverage)",
    );
  });

  it("When selected and omitted assertions exist, then both are listed", () => {
    const report = buildRunReport(input());

    assert.deepEqual(report.selectedAssertions, [
      "API-WIDGET-001",
      "API-WIDGET-002",
    ]);
    assert.deepEqual(report.omittedAssertions, [
      { id: "API-WIDGET-007", reason: "callbacks are not generated" },
    ]);
  });

  it("When evidence holds secrets, then the JSON and readable reports contain none and the withheld evidence is disclosed", () => {
    const report = buildRunReport(input());
    const json = JSON.stringify(report);
    const text = renderReport(report);

    assert.ok(!json.includes(TOKEN));
    assert.ok(!text.includes(TOKEN));
    assert.match(text, /withheld/i);
    const failed = report.results.find((r) => r.status === "failed");
    assert.equal(failed?.evidence?.responseBody.status, "withheld");
  });

  it("When a non-passing scenario has no reason, then the report is refused rather than hiding why", () => {
    const bad = input();
    bad.results = [{ scenario: "API-X-001", status: "skipped" }];

    assert.throws(() => buildRunReport(bad), /reason/);
  });

  it("When the environment reference looks like a URL with credentials or a secret, then the report is refused", () => {
    const bad = input();
    bad.provenance = {
      ...bad.provenance,
      environmentRef: `https://u:${TOKEN}@x.test`,
    };

    assert.throws(() => buildRunReport(bad), /environment reference/i);
  });

  it("When the readable report is produced, then it lists each scenario status and the totals", () => {
    const text = renderReport(buildRunReport(input()));

    assert.match(text, /API-WIDGET-002 \| failed/);
    assert.match(
      text,
      /1 passed, 1 failed, 1 blocked, 1 skipped, 1 cancelled, 1 error/,
    );
  });
});
