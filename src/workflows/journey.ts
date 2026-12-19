import { z } from "zod";
import { parseExactOrigin } from "../net/origin-policy.js";
import { sensitiveKey, looksSecret } from "../redaction.js";
import { createRateLimiter } from "../run-lifecycle/rate-limit.js";
import {
  approveRequest,
  type RunSettingsSnapshot,
} from "../run-settings/index.js";

const id = z.string().regex(/^[a-zA-Z][a-zA-Z0-9_-]{0,29}$/);
const step = z.strictObject({
  id,
  method: z.enum(["GET", "HEAD"]),
  path: z
    .string()
    .regex(/^\/[A-Za-z0-9_/-]{0,180}$/)
    .refine((p) => !p.includes("//")),
  status: z.int().min(100).max(599),
  maxMs: z.int().positive().max(30000),
  expect: z
    .strictObject({
      field: id,
      value: z.union([z.boolean(), z.number(), z.string().max(64)]),
    })
    .optional(),
  capture: id.optional(),
  from: id.optional(),
});
const plan = z.strictObject({
  revision: z.int().positive(),
  steps: z.array(step).min(1).max(32),
});
export type Journey = z.infer<typeof plan>;
export function reviewPlan(input: unknown): Journey {
  const parsed = plan.safeParse(input);
  if (!parsed.success) throw new Error("Unsupported journey syntax");
  const seen = new Set<string>(),
    bindings = new Set<string>();
  for (const s of parsed.data.steps) {
    if (typeof s.expect?.value === "string" && /[$`{}]|=>/.test(s.expect.value))
      throw new Error("Expressions unavailable");
    if (seen.has(s.id) || (s.from && !bindings.has(s.from)))
      throw new Error("Duplicate or missing prerequisite");
    if (
      [s.capture, s.expect?.field].some((k) => k && sensitiveKey(k)) ||
      (typeof s.expect?.value === "string" && looksSecret(s.expect.value))
    )
      throw new Error("Sensitive literal or binding");
    seen.add(s.id);
    if (s.capture) bindings.add(s.id);
  }
  return parsed.data;
}

const SOURCE_PREFIX = "export default ";

function parseJourneySourceJson(source: string): unknown {
  if (
    source.length > 32768 ||
    !source.startsWith(SOURCE_PREFIX) ||
    !source.endsWith(";")
  )
    throw new Error("Unsupported source");
  return JSON.parse(source.slice(SOURCE_PREFIX.length, -1)) as unknown;
}

// Restrict editable code to one declarative default export. Never evaluate user code.
export function toSource(input: unknown) {
  return SOURCE_PREFIX + JSON.stringify(reviewPlan(input), null, 2) + ";";
}
export function fromSource(source: string) {
  let parsed: unknown;
  try {
    parsed = parseJourneySourceJson(source);
  } catch (error) {
    if (error instanceof Error && error.message === "Unsupported source")
      throw error;
    throw new Error("Invalid request declaration", { cause: error });
  }
  return reviewPlan(parsed);
}

interface Reply {
  status: number;
  body: unknown;
}
export type LocalFixture = (request: {
  path: string;
  method: string;
  signal: AbortSignal;
}) => Promise<Reply>;
export interface JourneyStepResult {
  id: string;
  status: "passed" | "failed" | "blocked" | "error" | "cancelled";
  reason: string;
  elapsedMs: number;
}
export async function runJourney(
  input: unknown,
  snapshot: RunSettingsSnapshot,
  origin: string,
  fixture: LocalFixture,
  signal: AbortSignal,
  onStep?: (result: JourneyStepResult) => void,
) {
  const { steps } = reviewPlan(input);
  if (
    !snapshot.customerExecutionApproved ||
    snapshot.environment !== "nonproduction" ||
    !parseExactOrigin(origin, { loopback: "ip-only" }) ||
    steps.some(
      (s) =>
        !approveRequest(snapshot, { url: origin + s.path, method: s.method })
          .allowed,
    )
  )
    throw new Error("Unapproved journey");
  const cancelled = () => signal.aborted;
  const values = new Map<string, string>();
  const results: JourneyStepResult[] = [];
  const record = (entry: JourneyStepResult) => {
    results.push(entry);
    onStep?.(entry);
  };
  const limiter = createRateLimiter(snapshot.limits.maxRequestsPerSecond);
  let blocked = false;
  for (const s of steps) {
    const value = s.from ? values.get(s.from) : undefined;
    if (blocked || cancelled() || (s.from && !value)) {
      record({
        id: s.id,
        status: cancelled() ? "cancelled" : "blocked",
        reason: "Prerequisite unavailable",
        elapsedMs: 0,
      });
      blocked = true;
      continue;
    }
    try {
      await limiter.acquire(signal);
      signal.throwIfAborted();
    } catch {
      if (cancelled()) {
        record({
          id: s.id,
          status: "cancelled",
          reason: "Cancelled",
          elapsedMs: 0,
        });
        blocked = true;
        continue;
      }
      record({
        id: s.id,
        status: "error",
        reason: "Rate limiter unavailable",
        elapsedMs: 0,
      });
      blocked = true;
      continue;
    }
    const start = performance.now();
    try {
      const reply = await fixture({
        method: s.method,
        path: value ? s.path + "/" + value : s.path,
        signal,
      });
      const elapsedMs = Math.ceil(performance.now() - start);
      const field = (key: string): unknown =>
        reply.body &&
        typeof reply.body === "object" &&
        Object.hasOwn(reply.body, key)
          ? Reflect.get(reply.body, key)
          : undefined;
      const captured = s.capture ? field(s.capture) : undefined;
      const reason = cancelled()
        ? "Cancelled"
        : reply.status !== s.status
          ? "Status mismatch"
          : elapsedMs > s.maxMs
            ? "Response time exceeded"
            : s.expect && field(s.expect.field) !== s.expect.value
              ? "Business assertion failed"
              : s.capture &&
                  (typeof captured !== "string" ||
                    !id.safeParse(captured).success ||
                    looksSecret(captured))
                ? "Invalid binding"
                : "";
      blocked = !!reason;
      if (!blocked && typeof captured === "string") values.set(s.id, captured);
      record({
        id: s.id,
        status: cancelled() ? "cancelled" : blocked ? "failed" : "passed",
        reason,
        elapsedMs,
      });
    } catch {
      blocked = true;
      record({
        id: s.id,
        status: cancelled() ? "cancelled" : "error",
        reason: "Request incomplete",
        elapsedMs: Math.ceil(performance.now() - start),
      });
    }
  }
  return results;
}

// Both editor modes commit through the same validator. Invalid edits retain the last valid plan.
export function createEditor(input: unknown) {
  let current = reviewPlan(input),
    focus = 0;
  return {
    visual: () => structuredClone(current),
    source: () => toSource(current),
    edit(value: unknown) {
      try {
        const next =
          typeof value === "string" ? fromSource(value) : reviewPlan(value);
        current = next;
        focus = Math.min(focus, current.steps.length - 1);
        return true;
      } catch {
        let raw: unknown = value;
        if (typeof value === "string") {
          try {
            raw = parseJourneySourceJson(value);
          } catch {
            return false;
          }
        }
        const parsed = z
          .object({ steps: z.array(z.unknown()).max(32) })
          .safeParse(raw);
        if (parsed.success) {
          const steps = parsed.data.steps;
          focus = steps.findIndex((_, i) => {
            try {
              reviewPlan({ revision: 1, steps: steps.slice(0, i + 1) });
              return false;
            } catch {
              return true;
            }
          });
          focus = Math.max(0, focus);
        }
        return false;
      }
    },
    focus: () => focus,
    navigate(key: "ArrowUp" | "ArrowDown" | "Home" | "End") {
      const last = current.steps.length - 1;
      focus =
        key === "Home"
          ? 0
          : key === "End"
            ? last
            : Math.min(last, Math.max(0, focus + (key === "ArrowUp" ? -1 : 1)));
      return focus;
    },
  };
}
