import type { Problem, RunSettingsSnapshot } from "./types.js";

export type CredentialResult =
  | { readonly ok: true; readonly values: Readonly<Record<string, string>> }
  | { readonly ok: false; readonly problems: readonly Problem[] };

/**
 * Resolve credential values from the customer-controlled environment only. Values stay in memory
 * and are never written to the snapshot, configuration examples or reports.
 */
export function resolveCredentials(
  snapshot: RunSettingsSnapshot,
  env: Readonly<Record<string, string | undefined>>,
): CredentialResult {
  const values: Record<string, string> = Object.create(null) as Record<
    string,
    string
  >;
  const problems: Problem[] = [];
  for (const ref of snapshot.credentialRefs) {
    const value = Object.hasOwn(env, ref.source.variable)
      ? env[ref.source.variable]
      : undefined;
    if (value === undefined || value === "") {
      problems.push({
        code: "credential-missing",
        message: `Credential reference ${ref.name} is not available in the customer environment.`,
      });
    } else {
      values[ref.name] = value;
    }
  }
  return problems.length > 0 ? { ok: false, problems } : { ok: true, values };
}
