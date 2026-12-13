// Centralized environment boundary for the one-shot API test-runner entrypoint.
export function readRunnerEnv(): Readonly<Record<string, string | undefined>> {
  return process.env;
}
