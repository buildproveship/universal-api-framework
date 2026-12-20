// Test classification: integration
// Review status: Not Reviewed
// Evidence: synthetic
// Scope: the runner entrypoint resolves its target, runs an injected suite, writes summary.json under BPS_OUT_DIR/BPS_RUN_ID (with deprecated RR_* fallback), logs only deprecated variable names (never values), and returns the documented exit code; it spawns no process and makes no network request.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import { runRunner } from "../src/runner/cli.js";

describe("Given the runner entrypoint", () => {
  let out = "";
  before(() => {
    out = mkdtempSync(join(tmpdir(), "bps-runner-"));
  });
  after(() => {
    rmSync(out, { recursive: true, force: true });
  });

  const passing = () =>
    Promise.resolve({ total: 1, passed: 1, failed: 0, skipped: 0 });
  const readSummary = (runId: string) =>
    JSON.parse(readFileSync(join(out, runId, "summary.json"), "utf8")) as {
      runId: string;
      suite: string;
      exitCode: number;
      target: string;
      totals: {
        total: number;
        passed: number;
        failed: number;
        skipped: number;
      };
      durationMs: number;
    };

  it("When the suite passes with BPS_* variables, then it exits 0, writes summary.json, and emits no deprecation notice", async () => {
    const lines: string[] = [];
    const code = await runRunner(
      {
        BPS_BASE_URL: "http://127.0.0.1:8080",
        BPS_RUN_ID: "run-pass",
        BPS_OUT_DIR: out,
        BPS_SUITE: "dist/tests/smoke.test.js",
      },
      { runSuite: passing, log: (line) => lines.push(line) },
    );

    assert.equal(code, 0);
    assert.doesNotMatch(lines.join("\n"), /Deprecated env var/);
    const summary = readSummary("run-pass");
    assert.deepEqual(summary, {
      runId: "run-pass",
      suite: "dist/tests/smoke.test.js",
      exitCode: 0,
      target: "http://127.0.0.1:8080",
      totals: { total: 1, passed: 1, failed: 0, skipped: 0 },
      durationMs: summary.durationMs,
    });
  });

  it("When BPS_* variables are unset, then deprecated RR_* aliases work and only variable names are logged", async () => {
    const lines: string[] = [];
    const code = await runRunner(
      {
        RR_BASE_URL: "http://127.0.0.1:8080",
        RR_RUN_ID: "run-rr-alias",
        RR_OUT_DIR: out,
        RR_SUITE: "dist/tests/smoke.test.js",
        RR_API_TOKEN: "rr-alias-secret-token",
      },
      { runSuite: passing, log: (line) => lines.push(line) },
    );

    assert.equal(code, 0);
    const output = lines.join("\n");
    assert.match(
      output,
      /Deprecated env var\(s\) in use \(RR_BASE_URL, RR_RUN_ID, RR_SUITE, RR_OUT_DIR\)/,
    );
    assert.doesNotMatch(output, /rr-alias-secret-token/);
    const summary = readSummary("run-rr-alias");
    assert.equal(summary.runId, "run-rr-alias");
    assert.equal(summary.exitCode, 0);
  });

  it("When BPS_* variables are explicitly empty, then they fail closed instead of falling back to RR_* aliases", async () => {
    const cases: { name: string; env: Record<string, string> }[] = [
      {
        name: "BPS_BASE_URL",
        env: {
          BPS_BASE_URL: "",
          RR_BASE_URL: "http://127.0.0.1:8080",
          BPS_RUN_ID: "run-empty-base-url",
          BPS_OUT_DIR: out,
        },
      },
      {
        name: "BPS_ALLOWED_TARGET_HOSTS",
        env: {
          BPS_BASE_URL: "https://staging.internal.example",
          BPS_ALLOWED_TARGET_HOSTS: "",
          RR_ALLOWED_TARGET_HOSTS: "staging.internal.example",
          BPS_RUN_ID: "run-empty-allowed-hosts",
          BPS_OUT_DIR: out,
        },
      },
      {
        name: "BPS_RUN_ID",
        env: {
          BPS_BASE_URL: "http://127.0.0.1:8080",
          BPS_RUN_ID: "",
          RR_RUN_ID: "run-rr-fallback",
          BPS_OUT_DIR: out,
        },
      },
      {
        name: "BPS_SUITE",
        env: {
          BPS_BASE_URL: "http://127.0.0.1:8080",
          BPS_RUN_ID: "run-empty-suite",
          BPS_SUITE: "",
          RR_SUITE: "dist/tests/smoke.test.js",
          BPS_OUT_DIR: out,
        },
      },
      {
        name: "BPS_OUT_DIR",
        env: {
          BPS_BASE_URL: "http://127.0.0.1:8080",
          BPS_RUN_ID: "run-empty-out-dir",
          BPS_OUT_DIR: "",
          RR_OUT_DIR: out,
        },
      },
    ];
    const origCwd = process.cwd();
    try {
      process.chdir(out);
      for (const testCase of cases) {
        const lines: string[] = [];
        let ran = false;
        const code = await runRunner(testCase.env, {
          runSuite: () => {
            ran = true;
            return passing();
          },
          log: (line) => lines.push(line),
        });
        assert.equal(code, 2, `${testCase.name} should exit 2`);
        assert.equal(ran, false, `${testCase.name} should not run suite`);
        assert.doesNotMatch(
          lines.join("\n"),
          /Deprecated env var/,
          `${testCase.name} should not fall back to RR_*`,
        );
      }
    } finally {
      process.chdir(origCwd);
    }
    const emptyAliasLines: string[] = [];
    const emptyAliasCode = await runRunner(
      {
        BPS_BASE_URL: "http://127.0.0.1:8080",
        RR_RUN_ID: "",
        BPS_OUT_DIR: out,
      },
      { runSuite: passing, log: (line) => emptyAliasLines.push(line) },
    );
    assert.equal(emptyAliasCode, 0);
    assert.doesNotMatch(emptyAliasLines.join("\n"), /Deprecated env var/);
  });

  it("When both BPS_* and RR_* variables are set, then BPS_* takes precedence without emitting a deprecation notice", async () => {
    const lines: string[] = [];
    const code = await runRunner(
      {
        BPS_BASE_URL: "http://127.0.0.1:8080",
        RR_BASE_URL: "https://blocked.example.test",
        BPS_RUN_ID: "run-bps-wins",
        RR_RUN_ID: "../invalid",
        BPS_OUT_DIR: out,
        RR_OUT_DIR: "/nonexistent-rr-alias-out",
        BPS_SUITE: "dist/tests/smoke.test.js",
        RR_SUITE: "unknown",
      },
      { runSuite: passing, log: (line) => lines.push(line) },
    );

    assert.equal(code, 0);
    assert.doesNotMatch(lines.join("\n"), /Deprecated env var/);
    const summary = readSummary("run-bps-wins");
    assert.equal(summary.runId, "run-bps-wins");
    assert.equal(summary.suite, "dist/tests/smoke.test.js");
  });

  it("When BPS_SUITE is not set, then the smoke suite is the default", async () => {
    let suite = "";
    await runRunner(
      {
        BPS_BASE_URL: "http://127.0.0.1:8080",
        BPS_RUN_ID: "run-default",
        BPS_OUT_DIR: out,
      },
      {
        runSuite: (requested) => {
          suite = requested;
          return passing();
        },
        log: () => undefined,
      },
    );

    assert.equal(suite, "dist/tests/smoke.test.js");
  });

  it("When the suite has a failure, then it exits 1", async () => {
    const code = await runRunner(
      {
        BPS_BASE_URL: "http://127.0.0.1:8080",
        BPS_RUN_ID: "run-fail",
        BPS_OUT_DIR: out,
      },
      {
        runSuite: () =>
          Promise.resolve({ total: 2, passed: 1, failed: 1, skipped: 0 }),
        log: () => undefined,
      },
    );

    assert.equal(code, 1);
  });

  it("When the target is refused, then it exits 2 without running the suite and writes no summary", async () => {
    let ran = false;
    const code = await runRunner(
      {
        BPS_BASE_URL: "https://example.test",
        BPS_RUN_ID: "run-refused",
        BPS_OUT_DIR: out,
      },
      {
        runSuite: () => {
          ran = true;
          return passing();
        },
        log: () => undefined,
      },
    );

    assert.equal(code, 2);
    assert.equal(ran, false);
    assert.throws(() =>
      readFileSync(join(out, "run-refused", "summary.json"), "utf8"),
    );
  });

  it("When BPS_ or RR_ token-like values are set, then none are logged", async () => {
    const lines: string[] = [];
    await runRunner(
      {
        BPS_BASE_URL: "http://127.0.0.1:8080",
        BPS_RUN_ID: "run-log",
        BPS_OUT_DIR: out,
        BPS_API_TOKEN: "super-secret-bps-token",
        RR_API_TOKEN: "super-secret-rr-token",
      },
      { runSuite: passing, log: (line) => lines.push(line) },
    );

    assert.doesNotMatch(
      lines.join("\n"),
      /super-secret-bps-token|super-secret-rr-token/,
    );
  });

  it("When BPS_RUN_ID is not set, then a UUID is generated", async () => {
    const lines: string[] = [];
    await runRunner(
      { BPS_BASE_URL: "http://127.0.0.1:8080", BPS_OUT_DIR: out },
      { runSuite: passing, log: (line) => lines.push(line) },
    );

    assert.match(
      lines.join("\n"),
      /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/,
    );
  });
});
