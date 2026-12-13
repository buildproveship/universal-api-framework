import { z } from "zod";
const config = z.strictObject({
  interval: z.union([z.literal(5), z.literal(10), z.literal(60)]),
  threshold: z.int().min(1).max(10),
  recovery: z.int().min(1).max(10),
  revision: z.int().positive(),
  settingsHash: z.string().regex(/^[a-f0-9]{64}$/),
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
  ): Promise<void>;
  canNotify(destination: Plan["destination"]): boolean;
}
// One instance per approved monitor. Scheduling and destination credentials belong to the host.
export function createMonitor(input: Plan, ports: Ports) {
  const plan = Object.freeze(config.parse(input));
  const history: Occurrence[] = [];
  const pending: { event: "incident" | "recovery"; slot: number }[] = [];
  let active: AbortController | undefined,
    last = -1,
    paused = true,
    incident = false,
    failures = 0,
    passes = 0;
  function append(row: Occurrence) {
    history.push(row);
    if (history.length > 256) history.shift();
    return { ...row };
  }
  return {
    plan,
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
      const start = performance.now();
      try {
        try {
          row.status = await ports.run(plan, controller.signal);
        } catch {
          row.status = "unknown";
        }
        row.elapsedMs = Math.ceil(performance.now() - start);
        if (controller.signal.aborted) row.status = "cancelled";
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
            if (ports.canNotify(plan.destination)) {
              await ports.send(
                plan.destination,
                notification.event,
                notification.slot,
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
        active = undefined;
      }
    },
  };
}
