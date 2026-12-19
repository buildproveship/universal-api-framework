// Reconciles freshly generated suggestions with the earlier ones a customer has reviewed. Stable suggestion IDs
// prevent duplicates, customer edits are kept, an unchanged case keeps its review, and a changed case keeps its edit
// but its review becomes stale and needs a fresh decision. Removed cases are listed, never deleted silently.
import type { Suggestion } from "./generate.js";

type ReviewStatus = "pending" | "approved" | "rejected" | "stale";

export type ReviewedSuggestion = Suggestion & {
  readonly edit?: { readonly assertion?: string };
  readonly review?: { readonly status: ReviewStatus };
};

export interface Reconciliation {
  readonly added: readonly string[];
  readonly removed: readonly string[];
  readonly changed: readonly string[];
  readonly merged: readonly ReviewedSuggestion[];
}

export function reconcileSuggestions(
  previous: readonly ReviewedSuggestion[],
  next: readonly Suggestion[],
): Reconciliation {
  const old = new Map(previous.map((s) => [s.suggestionId, s]));
  const nextIds = new Set(next.map((s) => s.suggestionId));
  const added: string[] = [];
  const changed: string[] = [];
  const merged: ReviewedSuggestion[] = next.map((fresh) => {
    const prior = old.get(fresh.suggestionId);
    if (!prior) {
      added.push(fresh.suggestionId);
      return fresh;
    }
    const edit = prior.edit ? { edit: prior.edit } : {};
    if (prior.contentHash === fresh.contentHash) {
      return {
        ...fresh,
        ...edit,
        ...(prior.review ? { review: prior.review } : {}),
      };
    }
    changed.push(fresh.suggestionId);
    return {
      ...fresh,
      ...edit,
      ...(prior.review ? { review: { status: "stale" as const } } : {}),
    };
  });
  const removed = previous
    .map((s) => s.suggestionId)
    .filter((id) => !nextIds.has(id));
  return { added, removed, changed, merged };
}

// One trusted TCM partition per suite. Unlike stateless reconcileSuggestions(), queue reviews bind to a specific source revision (specVersion + specHash): advancing specVersion marks carried-over reviews stale until re-decided.
export function reviewQueue() {
  let rows: readonly ReviewedSuggestion[] = [];
  let version = 0,
    hash = "";
  return {
    sync(
      next: readonly Suggestion[],
      source?: Pick<Suggestion, "specHash" | "specVersion">,
    ) {
      const first = source ?? next[0];
      if (
        !first ||
        !Number.isSafeInteger(first.specVersion) ||
        first.specVersion < 1 ||
        !/^[a-f0-9]{64}$/.test(first.specHash) ||
        first.specVersion < version ||
        (first.specVersion === version && hash !== first.specHash) ||
        next.some(
          (s) =>
            s.specVersion !== first.specVersion ||
            s.specHash !== first.specHash,
        )
      )
        throw new Error("Invalid source revision");
      const unique = new Map<string, Suggestion>();
      for (const s of next) {
        const prior = unique.get(s.suggestionId);
        if (prior && prior.contentHash !== s.contentHash)
          throw new Error("Conflicting proposal");
        if ("review" in s || "edit" in s)
          throw new Error("Unexpected review metadata");
        unique.set(s.suggestionId, s);
      }
      const merged = reconcileSuggestions(
        rows,
        Array.from(unique.values()),
      ).merged;
      rows = structuredClone(
        merged.map((s) =>
          s.review && version !== first.specVersion
            ? { ...s, review: { status: "stale" as const } }
            : s,
        ),
      );
      version = first.specVersion;
      hash = first.specHash;
      return structuredClone(rows);
    },
    decide(
      id: string,
      revision: number,
      contentHash: string,
      status: "approved" | "rejected",
      assertion: string,
    ) {
      if (
        revision !== version ||
        !rows.some(
          (r) => r.suggestionId === id && r.contentHash === contentHash,
        )
      )
        throw new Error("Unknown proposal");
      rows = rows.map((r) =>
        r.suggestionId === id
          ? { ...r, review: { status }, edit: { assertion } }
          : r,
      );
    },
    reviewed(revision: number) {
      return revision === version
        ? structuredClone(
            rows.filter(
              (r) => r.review?.status === "approved" && r.kind !== "gap",
            ),
          )
        : [];
    },
  };
}
