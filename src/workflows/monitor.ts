import { addAbortListener } from "node:events";
import canonicalize from "canonicalize";
import { looksSecret } from "../redaction.js";
import { z } from "zod";
const routingId = z.union([
  z.uuid(),
  z
    .string()
    .regex(/^[a-zA-Z0-9_-]{1,64}$/)
    .refine((v) => !looksSecret(v)),
]);
const config = z.strictObject({
  interval: z.union([z.literal(5), z.literal(10), z.literal(60)]),
  threshold: z.int().min(1).max(10),
  recovery: z.int().min(1).max(10),
  revision: z.int().positive(),
  settingsHash: z.string().regex(/^[a-f0-9]{64}$/),
  routing: z
    .strictObject({
      customerId: routingId,
      projectId: routingId,
      monitorId: routingId,
      destinationId: routingId,
    })
    .optional(),
  destination: z.enum(["slack", "teams", "pagerduty"]),
});
type Plan = z.infer<typeof config>;
type Status = "pass" | "fail" | "unknown" | "blocked" | "cancelled" | "overlap";
interface Occurrence {
  slot: number;
  status: Status;
  elapsedMs: number;
  delivery: "none" | "failed" | "delivered";
}
interface Ports {
  permitted(plan: Readonly<Plan>): boolean;
  run(
    plan: Readonly<Plan>,
    signal: AbortSignal,
  ): Promise<"pass" | "fail" | "unknown">;
  send(
    destination: Plan["destination"],
    event: "incident" | "recovery",
    slot: number,
    routing: Plan["routing"],
    signal: AbortSignal,
  ): Promise<void>;
  canNotify(
    destination: Plan["destination"],
    routing: Plan["routing"],
  ): boolean;
}
// Bound the wait even when the adapter ignores cancellation. Late settlement cannot
// mutate the occurrence or acknowledge a pending notification.
async function bounded<T>(
  signal: AbortSignal,
  start: () => Promise<T>,
): Promise<T> {
  signal.throwIfAborted();
  const operation = start();
  // Observe late failures even when cancellation wins. Race the original so early failures still propagate.
  void operation.catch(() => undefined);
  let listener: ReturnType<typeof addAbortListener> | undefined;
  const stopped = new Promise<never>((_, reject) => {
    listener = addAbortListener(signal, () => {
      reject(new Error("Monitor stopped"));
    });
  });
  try {
    const result = await Promise.race([stopped, operation]);
    signal.throwIfAborted();
    return result;
  } finally {
    listener?.[Symbol.dispose]();
  }
}
// One instance per approved monitor. Scheduling and destination credentials belong to the host.
const counter = z.int().nonnegative();
const checkpointSchema = z.strictObject({
  version: z.literal(1),
  plan: config,
  history: z
    .array(
      z.strictObject({
        slot: counter,
        elapsedMs: counter,
        status: z.enum([
          "pass",
          "fail",
          "unknown",
          "blocked",
          "cancelled",
          "overlap",
        ]),
        delivery: z.enum(["none", "failed", "delivered"]),
      }),
    )
    .max(256),
  pending: z
    .array(
      z.strictObject({
        event: z.enum(["incident", "recovery"]),
        slot: counter,
      }),
    )
    .max(2),
  last: z.int().min(-1),
  paused: z.boolean(),
  incident: z.boolean(),
  failures: counter,
  passes: counter,
});
interface Checkpoint {
  version: 1;
  plan: Plan;
  history: Occurrence[];
  pending: { event: "incident" | "recovery"; slot: number }[];
  last: number;
  paused: boolean;
  incident: boolean;
  failures: number;
  passes: number;
}
// Checkpoints cross a trusted host boundary only, between settled ticks.
export function createMonitor(input: Plan, ports: Ports, saved?: Checkpoint) {
  const plan = Object.freeze(config.parse(input));
  if (plan.routing) Object.freeze(plan.routing);
  const state = checkpointSchema.optional().parse(saved);
  if (state && (!plan.routing || !state.plan.routing))
    throw new Error("Scoped monitor required");
  if (state && canonicalize(plan) !== canonicalize(state.plan))
    throw new Error("Monitor scope mismatch");
  const history: Occurrence[] = state?.history ?? [];
  const pending: { event: "incident" | "recovery"; slot: number }[] =
    state?.pending ?? [];
  let active: AbortController | undefined,
    last = state?.last ?? -1,
    paused = state?.paused ?? true,
    incident = state?.incident ?? false,
    failures = state?.failures ?? 0,
    passes = state?.passes ?? 0;
  function append(row: Occurrence) {
    history.push(row);
    if (history.length > 256) history.shift();
    return { ...row };
  }
  return {
    plan,
    checkpoint(): Checkpoint {
      if (active || !plan.routing)
        throw new Error("Scoped idle monitor required");
      return structuredClone({
        version: 1,
        plan,
        history,
        pending,
        last,
        paused,
        incident,
        failures,
        passes,
      });
    },
    history: () => structuredClone(history),
    enable() {
      if (!ports.permitted(plan)) throw new Error("Approval unavailable");
      paused = false;
    },
    pause() {
      paused = true;
      active?.abort();
      failures = passes = 0;
    },
    async tick(now: number) {
      if (!Number.isSafeInteger(now) || now < 0)
        throw new RangeError("Invalid time");
      const slot = Math.floor(now / (plan.interval * 60000));
      if (paused || slot <= last) return;
      if (slot > last + 1) {
        failures = passes = 0;
        if (last >= 0)
          append({
            slot: last + 1,
            status: "unknown",
            elapsedMs: 0,
            delivery: "none",
          });
      }
      last = slot;
      const row: Occurrence = {
        slot,
        status: "blocked",
        elapsedMs: 0,
        delivery: "none",
      };
      if (active) {
        row.status = "overlap";
        return append(row);
      }
      if (!ports.permitted(plan)) {
        failures = passes = 0;
        return append(row);
      }
      const controller = new AbortController();
      active = controller;
      const deadline = setTimeout(() => {
        controller.abort();
      }, 60000);
      const start = performance.now();
      try {
        try {
          row.status = await bounded(controller.signal, () =>
            ports.run(plan, controller.signal),
          );
        } catch {
          row.status = "unknown";
        }
        row.elapsedMs = Math.ceil(performance.now() - start);
        if (controller.signal.aborted) row.status = "cancelled";
        else if (!ports.permitted(plan)) row.status = "blocked";
        failures = row.status === "fail" ? failures + 1 : 0;
        passes = row.status === "pass" ? passes + 1 : 0;
        const event = incident
          ? passes >= plan.recovery
            ? "recovery"
            : undefined
          : failures >= plan.threshold
            ? "incident"
            : undefined;
        if (event) {
          incident = event === "incident";
          // Coalesce repeated outage cycles during an outage of the delivery port.
          if (pending.length < 2) pending.push({ event, slot });
          else pending.pop();
        }
        while (pending.length && !controller.signal.aborted) {
          const notification = pending[0];
          if (!notification) break;
          row.delivery = "failed";
          try {
            if (
              ports.permitted(plan) &&
              ports.canNotify(plan.destination, plan.routing)
            ) {
              await bounded(controller.signal, () =>
                ports.send(
                  plan.destination,
                  notification.event,
                  notification.slot,
                  plan.routing,
                  controller.signal,
                ),
              );
              pending.shift();
              row.delivery = "delivered";
            } else break;
          } catch {
            break;
          }
        }
        return append(row);
      } finally {
        clearTimeout(deadline);
        active = undefined;
      }
    },
  };
}
