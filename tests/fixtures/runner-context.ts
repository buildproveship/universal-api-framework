// Test classification: integration
// Review status: Not Reviewed
// Evidence: synthetic
// Scope: receive the one-shot runner's validated target and output directory in the isolated test process.
const [, , mode, target, outDir] = process.argv;
export const runnerContext =
  mode === "--rr-suite" && target && outDir
    ? { baseUrl: target.replace(/\/$/, ""), outDir }
    : undefined;

// Assertion diffs and parser errors can contain the target's entire response.
export function safeCase(body: () => Promise<void>): () => Promise<void> {
  if (!runnerContext) return body;
  return async () => {
    try {
      await body();
    } catch {
      throw new Error("Target failed the synthetic API contract");
    }
  };
}
