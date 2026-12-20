// Centralized environment lookup for performance harness binaries.
export function readPathEnv(): string {
  return process.env.PATH ?? "";
}

/** Optional absolute path override inside a trusted directory for the Docker CLI executable. */
export function readDockerBinEnv(): string | undefined {
  const value = process.env.BPS_DOCKER_BIN;
  return value === undefined || value === "" ? undefined : value;
}
