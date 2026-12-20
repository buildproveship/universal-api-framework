// Centralized environment boundary for the one-shot API test-runner entrypoint.
export type RunnerEnv = Readonly<Record<string, string | undefined>>;

export interface RunnerSettingResolution {
  readonly value: string | undefined;
  readonly deprecatedKey: string | undefined;
}

export function readRunnerEnv(): RunnerEnv {
  return process.env;
}

function readOwn(env: RunnerEnv, key: string): string | undefined {
  if (!Object.hasOwn(env, key)) return undefined;
  return env[key];
}

/**
 * Read a runner setting preferring `BPS_*` and falling back to its deprecated
 * `RR_*` alias only when the `BPS_*` variable is unset. An explicit empty
 * `BPS_*` value overrides the alias and stays `""` so callers fail closed.
 */
export function readRunnerSetting(
  env: RunnerEnv,
  primaryKey: `BPS_${string}`,
  deprecatedKey: `RR_${string}`,
): RunnerSettingResolution {
  const primary = readOwn(env, primaryKey);
  if (primary !== undefined) {
    return { value: primary, deprecatedKey: undefined };
  }
  const alias = readOwn(env, deprecatedKey);
  if (alias !== undefined && alias !== "") {
    return { value: alias, deprecatedKey };
  }
  return { value: undefined, deprecatedKey: undefined };
}
