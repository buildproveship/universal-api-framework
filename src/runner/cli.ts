// Entrypoint of the one-shot API test-runner image. Inputs come from the environment (see README "Runner image").
// Exit codes: 0 passed, 1 failures, 2 config error (including a refused target). No BPS_/RR_ value other than the target
// origin, the run id and the suite name is ever logged.
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { readRunnerSetting, type RunnerEnv } from "./env.js";
import { runSuite } from "./suite.js";
import { buildSummary, exitCodeFor, type Totals } from "./summary.js";
import { resolveRunnerTarget, RunnerConfigError } from "./target.js";

const DEFAULT_SUITE = "dist/tests/smoke.test.js";
const DEFAULT_OUT_DIR = "/out";

interface Dependencies {
  readonly runSuite: (
    suite: string,
    outDir: string,
    target: URL,
  ) => Promise<Totals>;
  readonly log: (line: string) => void;
}

export async function runRunner(
  env: RunnerEnv,
  dependencies: Dependencies = { runSuite, log: console.log },
): Promise<0 | 1 | 2> {
  const { log } = dependencies;
  const baseUrlSetting = readRunnerSetting(env, "BPS_BASE_URL", "RR_BASE_URL");
  const allowedHostsSetting = readRunnerSetting(
    env,
    "BPS_ALLOWED_TARGET_HOSTS",
    "RR_ALLOWED_TARGET_HOSTS",
  );
  const runIdSetting = readRunnerSetting(env, "BPS_RUN_ID", "RR_RUN_ID");
  const suiteSetting = readRunnerSetting(env, "BPS_SUITE", "RR_SUITE");
  const outDirSetting = readRunnerSetting(env, "BPS_OUT_DIR", "RR_OUT_DIR");
  let target: URL;
  try {
    target = resolveRunnerTarget(env);
  } catch (error) {
    if (error instanceof RunnerConfigError) {
      log(`Config error: ${error.message}`);
      return exitCodeFor("config-error");
    }
    throw error;
  }
  const deprecatedKeys = [
    baseUrlSetting.deprecatedKey,
    allowedHostsSetting.deprecatedKey,
    runIdSetting.deprecatedKey,
    suiteSetting.deprecatedKey,
    outDirSetting.deprecatedKey,
  ].filter((key): key is string => key !== undefined);
  if (deprecatedKeys.length > 0) {
    log(
      `Deprecated env var(s) in use (${deprecatedKeys.join(", ")}); migrate to BPS_* names.`,
    );
  }
  const runId = runIdSetting.value ?? randomUUID();
  const suite = suiteSetting.value ?? DEFAULT_SUITE;
  if (
    outDirSetting.value === "" ||
    !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}$/.test(runId) ||
    ![DEFAULT_SUITE, "dist/tests/api-e2e.test.js"].includes(suite)
  ) {
    log(
      "Config error: invalid run reference, output directory, or unapproved suite.",
    );
    return 2;
  }
  const outDir = join(outDirSetting.value ?? DEFAULT_OUT_DIR, runId);
  mkdirSync(outDir, { recursive: true });
  log(`Run ${runId}: suite ${suite} against ${target.origin}`);

  const started = Date.now();
  const totals = await dependencies.runSuite(suite, outDir, target);
  const summary = buildSummary({
    runId,
    target,
    suite,
    totals,
    durationMs: Date.now() - started,
  });
  writeFileSync(
    join(outDir, "summary.json"),
    `${JSON.stringify(summary, null, 2)}\n`,
  );
  log(
    `Run ${runId}: ${String(totals.passed)} passed, ${String(totals.failed)} failed, exit ${String(summary.exitCode)}`,
  );
  return summary.exitCode;
}
