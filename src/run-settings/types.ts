export type HttpMethod =
  "GET" | "HEAD" | "OPTIONS" | "POST" | "PUT" | "PATCH" | "DELETE";

/** Customer and project that own a reference; a reference is usable only inside its own scope. */
export interface Scope {
  readonly customerId: string;
  readonly projectId: string;
}

interface ApprovedDestination {
  /** Exact origin (scheme, host, port); nothing is inferred from an imported specification. */
  readonly origin: string;
  readonly methods: readonly HttpMethod[];
}

/** A credential is only named here; its value is read from the customer's environment at run time. */
interface CredentialRef {
  readonly name: string;
  readonly scope: Scope;
  readonly source: { readonly kind: "env"; readonly variable: string };
}

interface DataRef {
  readonly id: string;
  readonly scope: Scope;
}

/** The jointly approved case, recipe and data revisions, checked together before any request. */
interface CaseBinding {
  readonly caseId: string;
  readonly caseRevision: number;
  readonly recipeId: string;
  readonly recipeRevision: number;
  readonly dataRevision: number;
}

interface RunLimits {
  readonly timeoutMs: number;
  readonly maxRequestsPerSecond: number;
  readonly maxConcurrency: number;
}

/** Production and destructive operations are off unless the settings say so explicitly. */
type ExplicitScope = "production" | "destructive";

export interface RunSettingsInput {
  readonly scope: Scope;
  readonly environment: "nonproduction" | "production";
  readonly customerExecutionApproved: boolean;
  readonly destinations: readonly ApprovedDestination[];
  readonly credentialRefs: readonly CredentialRef[];
  readonly dataRefs: readonly DataRef[];
  readonly bindings: readonly CaseBinding[];
  readonly limits: RunLimits;
  readonly explicitScopes: readonly ExplicitScope[];
}

export type ProblemCode =
  | "execution-not-approved"
  | "destinations-missing"
  | "destination-invalid"
  | "bindings-missing"
  | "limit-invalid"
  | "reference-out-of-scope"
  | "production-not-permitted"
  | "destructive-not-permitted"
  | "binding-stale"
  | "binding-revoked"
  | "binding-unavailable"
  | "credential-missing";

/** Messages name the missing prerequisite only; they never carry reference contents or values. */
export interface Problem {
  readonly code: ProblemCode;
  readonly message: string;
}

type BindingStatus = "current" | "stale" | "revoked" | "unavailable";

/** Port to the shared TCM/TDM contracts; this package never copies their validators or stores. */
export interface BindingValidator {
  validate(binding: CaseBinding, scope: Scope): Promise<BindingStatus>;
}

export interface RunSettingsSnapshot extends RunSettingsInput {
  /** SHA-256 of the canonical settings, so a changed input can never reuse a prior approval. */
  readonly hash: string;
}
