import type { Scope } from "./types.js";

export type LeaseOutcome = "succeeded" | "failed" | "cancelled" | "not-used";

type LeaseReservation =
  | { readonly status: "reserved"; readonly leaseId: string }
  | { readonly status: "missing" | "expired" | "unavailable" };

/** Port to TDM allocation; leasing itself stays in TDM and is not reimplemented here. */
export interface LeaseClient {
  reserve(ref: string, scope: Scope): Promise<LeaseReservation>;
  release(leaseId: string, outcome: LeaseOutcome): Promise<void>;
}

export type ReserveResult =
  | { readonly ok: true; readonly leases: Readonly<Record<string, string>> }
  | {
      readonly ok: false;
      readonly blocked: readonly {
        readonly ref: string;
        readonly reason: string;
      }[];
    };

/** Reserve every record or block the affected references; partial reservations are given back. */
export async function reserveLeases(
  refs: readonly string[],
  scope: Scope,
  client: LeaseClient,
): Promise<ReserveResult> {
  const leases: Record<string, string> = {};
  const blocked: { ref: string; reason: string }[] = [];
  for (const ref of refs) {
    const reservation = await client
      .reserve(ref, scope)
      .catch(() => ({ status: "unavailable" }) as const);
    if (reservation.status === "reserved") leases[ref] = reservation.leaseId;
    else blocked.push({ ref, reason: `lease-${reservation.status}` });
  }
  if (blocked.length === 0) return { ok: true, leases };
  await Promise.allSettled(
    Object.values(leases).map((id) => client.release(id, "not-used")),
  );
  return { ok: false, blocked };
}

export interface LeaseReleaseReport {
  readonly released: readonly string[];
  readonly unresolved: readonly string[];
}

/** Report the run outcome to TDM; a failed release stays visible instead of being assumed done. */
export async function releaseLeases(
  leases: Readonly<Record<string, string>>,
  outcome: LeaseOutcome,
  client: LeaseClient,
): Promise<LeaseReleaseReport> {
  const released: string[] = [];
  const unresolved: string[] = [];
  for (const [ref, leaseId] of Object.entries(leases)) {
    try {
      await client.release(leaseId, outcome);
      released.push(ref);
    } catch {
      unresolved.push(ref);
    }
  }
  return { released, unresolved };
}

export interface TestRecord {
  readonly id: string;
  readonly ownerScope: Scope;
  readonly createdByRun: boolean;
}

export interface CleanupReport {
  /** `complete` means every owned record was removed; it never claims the target was restored. */
  readonly status: "complete" | "incomplete";
  readonly removed: readonly string[];
  readonly skipped: readonly string[];
  readonly unresolved: readonly string[];
}

/** Remove only records this run created inside its own scope; report anything left behind. */
export async function runCleanup(
  records: readonly TestRecord[],
  scope: Scope,
  remove: (record: TestRecord) => Promise<void>,
): Promise<CleanupReport> {
  const removed: string[] = [];
  const skipped: string[] = [];
  const unresolved: string[] = [];
  for (const record of records) {
    const owned =
      record.createdByRun &&
      record.ownerScope.customerId === scope.customerId &&
      record.ownerScope.projectId === scope.projectId;
    if (!owned) {
      skipped.push(record.id);
      continue;
    }
    try {
      await remove(record);
      removed.push(record.id);
    } catch {
      unresolved.push(record.id);
    }
  }
  return {
    status: unresolved.length === 0 ? "complete" : "incomplete",
    removed,
    skipped,
    unresolved,
  };
}
