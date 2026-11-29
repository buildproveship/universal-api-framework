// Test classification: component
// Review status: Not Reviewed
// Evidence: synthetic
// Scope: leased-data reservation and owned-record cleanup against in-memory TDM and target doubles; it does not call real TDM or a target.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  reserveLeases,
  releaseLeases,
  runCleanup,
  type LeaseClient,
} from "../src/run-settings/index.js";

const scope = { customerId: "cust-a", projectId: "proj-1" };

function client(
  overrides: Partial<LeaseClient> = {},
): LeaseClient & { released: unknown[] } {
  const released: unknown[] = [];
  return {
    released,
    reserve: (ref) =>
      Promise.resolve({ status: "reserved", leaseId: `lease-${ref}` }),
    release: (leaseId, outcome) => {
      released.push({ leaseId, outcome });
      return Promise.resolve();
    },
    ...overrides,
  };
}

describe("Given leased-data references", () => {
  it("When every record is reserved, then the lease ids are returned", async () => {
    const result = await reserveLeases(["a", "b"], scope, client());

    assert.deepEqual(result, {
      ok: true,
      leases: { a: "lease-a", b: "lease-b" },
    });
  });

  for (const status of ["missing", "expired", "unavailable"] as const) {
    it(`When a lease is ${status}, then the affected references are blocked with the reason and reserved leases are released`, async () => {
      const c = client({
        reserve: (ref) =>
          Promise.resolve(
            ref === "b"
              ? { status }
              : { status: "reserved", leaseId: `lease-${ref}` },
          ),
      });

      const result = await reserveLeases(["a", "b"], scope, c);

      assert.deepEqual(result, {
        ok: false,
        blocked: [{ ref: "b", reason: `lease-${status}` }],
      });
      assert.deepEqual(c.released, [
        { leaseId: "lease-a", outcome: "not-used" },
      ]);
    });
  }

  it("When the run ends as succeeded, failed or cancelled, then TDM receives the agreed outcome and a failed release is visible", async () => {
    const c = client({
      release: (leaseId, outcome) =>
        leaseId === "l2"
          ? Promise.reject(new Error("tdm down"))
          : (c.released.push({ leaseId, outcome }), Promise.resolve()),
    });

    const report = await releaseLeases({ r1: "l1", r2: "l2" }, "cancelled", c);

    assert.deepEqual(c.released, [{ leaseId: "l1", outcome: "cancelled" }]);
    assert.deepEqual(report, { released: ["r1"], unresolved: ["r2"] });
  });
});

describe("Given a scenario that created and changed records", () => {
  const owned = { id: "o1", ownerScope: scope, createdByRun: true };
  const foreign = {
    id: "f1",
    ownerScope: { customerId: "cust-b", projectId: "p" },
    createdByRun: true,
  };
  const preexisting = { id: "p1", ownerScope: scope, createdByRun: false };

  it("When cleanup runs, then only owned records created by the run are removed", async () => {
    const removed: string[] = [];

    const report = await runCleanup(
      [owned, foreign, preexisting],
      scope,
      (r) => {
        removed.push(r.id);
        return Promise.resolve();
      },
    );

    assert.deepEqual(removed, ["o1"]);
    assert.deepEqual(report, {
      status: "complete",
      removed: ["o1"],
      skipped: ["f1", "p1"],
      unresolved: [],
    });
  });

  it("When a removal fails, then the report is incomplete, lists the record, and never claims restoration", async () => {
    const report = await runCleanup([owned], scope, () =>
      Promise.reject(new Error("boom")),
    );

    assert.deepEqual(report, {
      status: "incomplete",
      removed: [],
      skipped: [],
      unresolved: ["o1"],
    });
  });
});
