// Centralized environment lookup for performance harness binaries.
export function readPathEnv(): string {
  return process.env.PATH ?? "";
}

/** Optional absolute path override for the Docker CLI executable (e.g. Homebrew or custom installs). */
export function readDockerBinEnv(): string | undefined {
  const value = process.env.BPS_DOCKER_BIN;
  return value === undefined || value === "" ? undefined : value;
}
