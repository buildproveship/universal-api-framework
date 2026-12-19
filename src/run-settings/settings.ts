import canonicalize from "canonicalize";
import { parseExactOrigin } from "../net/origin-policy.js";
import { sha256 } from "../versioning/hash.js";
import type {
  BindingValidator,
  Problem,
  ProblemCode,
  RunSettingsInput,
  RunSettingsSnapshot,
  Scope,
} from "./types.js";

export type PrepareResult =
  | { readonly ok: true; readonly snapshot: RunSettingsSnapshot }
  | { readonly ok: false; readonly problems: readonly Problem[] };

const MESSAGES: Record<string, string> = {
  "execution-not-approved":
    "Customer execution approval is required before a run.",
  "destinations-missing": "At least one approved destination is required.",
  "destination-invalid":
    "Every approved destination must be an exact http or https origin.",
  "bindings-missing":
    "At least one approved case, recipe and data revision binding is required.",
  "limit-invalid":
    "Timeout, request rate and concurrency limits must be positive whole numbers.",
  "reference-out-of-scope":
    "A referenced credential or data item is not available to this project.",
  "production-not-permitted": "Production runs need explicit production scope.",
  "destructive-not-permitted":
    "Destructive methods need explicit destructive scope.",
  "binding-stale":
    "An approved case, recipe or data revision is stale and needs fresh review.",
  "binding-revoked": "An approved case, recipe or data revision was revoked.",
  "binding-unavailable":
    "An approved revision could not be validated, so the run is not admitted.",
};

function problem(code: Exclude<ProblemCode, "credential-missing">): Problem {
  return { code, message: MESSAGES[code] ?? code };
}

function sameScope(a: Scope, b: Scope): boolean {
  return a.customerId === b.customerId && a.projectId === b.projectId;
}

function hasUnique(values: readonly string[]): boolean {
  return new Set(values).size === values.length;
}

function isExactOrigin(value: string): boolean {
  return parseExactOrigin(value) !== undefined;
}

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

function staticProblems(input: RunSettingsInput): Problem[] {
  const found: Problem[] = [];
  if (!input.customerExecutionApproved)
    found.push(problem("execution-not-approved"));
  if (input.destinations.length === 0)
    found.push(problem("destinations-missing"));
  else if (
    !input.destinations.every((d) => isExactOrigin(d.origin)) ||
    !hasUnique(input.destinations.map((d) => d.origin))
  )
    found.push(problem("destination-invalid"));
  if (input.bindings.length === 0) found.push(problem("bindings-missing"));
  if (
    ![
      input.limits.timeoutMs,
      input.limits.maxConcurrency,
      input.limits.maxRequestsPerSecond,
    ].every((n) => Number.isInteger(n) && n > 0)
  )
    found.push(problem("limit-invalid"));
  const refs = [
    ...input.credentialRefs.map((r) => r.scope),
    ...input.dataRefs.map((r) => r.scope),
  ];
  if (
    !hasUnique(input.credentialRefs.map((r) => r.name)) ||
    !hasUnique(input.dataRefs.map((r) => r.id))
  )
    found.push(problem("reference-out-of-scope"));
  for (const refScope of refs)
    if (!sameScope(refScope, input.scope))
      found.push(problem("reference-out-of-scope"));
  if (
    input.environment === "production" &&
    !input.explicitScopes.includes("production")
  ) {
    found.push(problem("production-not-permitted"));
  }
  const destructive = input.destinations.some((d) =>
    d.methods.includes("DELETE"),
  );
  if (destructive && !input.explicitScopes.includes("destructive"))
    found.push(problem("destructive-not-permitted"));
  return found;
}

/**
 * Admit a run only when every prerequisite is present. Nothing here sends a request; unavailable
 * validation is a rejection, never an approved fallback.
 */
export async function prepareRunSettings(
  input: RunSettingsInput,
  deps: { readonly bindings: BindingValidator },
): Promise<PrepareResult> {
  input = structuredClone(input);
  const problems = staticProblems(input);
  if (problems.length > 0) return { ok: false, problems };

  const statuses = await Promise.all(
    input.bindings.map((binding) =>
      deps.bindings
        .validate(binding, input.scope)
        .catch(() => "unavailable" as const),
    ),
  );
  for (const status of statuses) {
    if (status !== "current") problems.push(problem(`binding-${status}`));
  }
  if (problems.length > 0) return { ok: false, problems };

  const hash = sha256(canonicalize(input) ?? "");
  return {
    ok: true,
    snapshot: deepFreeze(structuredClone({ ...input, hash })),
  };
}
