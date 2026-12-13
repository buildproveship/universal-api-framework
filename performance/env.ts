// Centralized environment lookup for performance harness binaries.
export function readPathEnv(): string {
  return process.env.PATH ?? "";
}
