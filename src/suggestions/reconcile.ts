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
