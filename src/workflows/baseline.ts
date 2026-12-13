import { z } from "zod";
const ref = z.string().regex(/^[a-zA-Z0-9._-]{1,80}$/);
const sample = z
  .strictObject({
    profile: ref,
    workload: ref,
    infrastructure: ref,
    contract: ref,
    serviceRevision: ref,
    testRevision: ref,
    requests: z.int().positive(),
    durationMs: z.number().positive(),
    p95Ms: z.number().nonnegative(),
    errors: z.int().nonnegative(),
    checksFailed: z.int().nonnegative(),
    settled: z.literal(true),
  })
  .refine((v) => v.errors <= v.requests);
const limits = z.strictObject({
  maxP95Ms: z.number().positive(),
  maxErrorRate: z.number().min(0).max(1),
  minRps: z.number().positive(),
});
export function comparePerformance(
  previous: unknown,
  current: unknown,
  policy: unknown,
) {
  const a = sample.safeParse(previous),
    b = sample.safeParse(current),
    gate = limits.safeParse(policy);
  if (!a.success || !b.success || !gate.success)
    return { state: "incomplete" } as const;
  const before = a.data,
    after = b.data;
  const mismatch = (
    [
      "profile",
      "workload",
      "infrastructure",
      "contract",
      "testRevision",
    ] as const
  ).filter((key) => before[key] !== after[key]);
  if (mismatch.length) return { state: "incomparable", mismatch } as const;
  const errorRate = after.errors / after.requests,
    rps = (after.requests * 1000) / after.durationMs;
  const failed =
    after.checksFailed > 0 ||
    errorRate > gate.data.maxErrorRate ||
    after.p95Ms > gate.data.maxP95Ms ||
    rps < gate.data.minRps;
  return {
    state: failed ? "failed" : "passed",
    previous: before.serviceRevision,
    current: after.serviceRevision,
    p95ChangeMs: after.p95Ms - before.p95Ms,
    errorRate,
    rps,
  } as const;
}
