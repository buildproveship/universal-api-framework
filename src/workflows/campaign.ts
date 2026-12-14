import { z } from "zod";
import { executeRun, type Scenario } from "../run-lifecycle/executor.js";
const scope = z.strictObject({
  target: z.literal("in-memory"),
  operation: z.literal("createWidget"),
  approved: z.literal(true),
  limit: z.int().min(1).max(3),
  timeoutMs: z.int().positive().max(10000).default(1000),
});
export function campaign(input: unknown) {
  const plan = Object.freeze({
    ...scope.parse(input),
    cleanup: "discard synthetic inputs",
    network: false,
    maxConcurrency: 1,
    expected: Object.freeze([400, 422]),
  });
  const cases = [{ count: -1 }, { count: "malformed" }, { count: null }].slice(
    0,
    plan.limit,
  );
  return {
    plan,
    cases: structuredClone(cases),
    async run(
      signal: AbortSignal,
      fixture: (value: unknown, signal: AbortSignal) => Promise<number>,
    ) {
      const completed = new Map<string, string>();
      const scenarios: Scenario[] = cases.map((value, index) => {
        const id = String(index + 1);
        return {
          id,
          async run({ signal: stop }) {
            const status = await fixture({ ...value }, stop);
            const accepted = plan.expected.includes(status);
            completed.set(
              id,
              accepted
                ? "expected-rejection"
                : status >= 500 && status < 600
                  ? "service-failure"
                  : "unexpected",
            );
            return accepted ? "pass" : "fail";
          },
        };
      });
      const report = await executeRun(scenarios, {
        signal,
        timeoutMs: plan.timeoutMs,
        maxConcurrency: plan.maxConcurrency,
      });
      return {
        version: 1,
        outcome: report.outcome,
        results: report.results.map(({ id, status }) => ({
          id,
          status:
            status === "pass" || status === "fail" ? completed.get(id) : status,
        })),
      };
    },
  };
}
