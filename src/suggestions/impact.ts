import { diffInventories } from "../versioning/diff.js";
import type { OperationInfo } from "../versioning/inventory.js";
import { generateSuggestions } from "./generate.js";
import { reconcileSuggestions, type ReviewedSuggestion } from "./reconcile.js";

export function reviewImpact(
  before: readonly OperationInfo[],
  after: readonly OperationInfo[],
  prior: readonly ReviewedSuggestion[],
  version: number,
  hash: string,
) {
  const diff = diffInventories(before, after);
  const affected = new Set([
    ...diff.removed,
    ...diff.changed.map((change) => change.id),
  ]);
  const next = generateSuggestions(after, {
    specVersion: version,
    specHash: hash,
  });
  const review = reconcileSuggestions(prior, next);
  return {
    diff,
    removed: review.removed,
    suggestions: review.merged.map((s) =>
      affected.has(s.operationId) && s.review
        ? { ...s, review: { status: "stale" as const } }
        : s,
    ),
    affectedCases: prior
      .filter((s) => affected.has(s.operationId))
      .map((s) => s.suggestionId),
  };
}
