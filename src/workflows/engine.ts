import { z } from "zod";
import {
  prepareRunSettings,
  type BindingValidator,
  type RunSettingsInput,
  type Scope,
} from "../run-settings/index.js";
import {
  executeRun,
  exitCodeFor,
  type RunResult,
} from "../run-lifecycle/executor.js";
import { createRunRegistry } from "../run-lifecycle/registry.js";
import { runJourney, toSource, type LocalFixture } from "./journey.js";
import { sha256 } from "../versioning/hash.js";
const ref = z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/);
const request = z.strictObject({
  version: z.literal(1),
  suite: ref,
  revision: z.int().positive(),
  retryKey: ref,
});
export interface Access extends Scope {
  expiresAt: number;
  permissions: readonly ("run" | "read" | "cancel")[];
}
interface Approved {
  settings: RunSettingsInput;
  origin: string;
  journey: unknown;
  fixture: LocalFixture;
}
type Outcome = Awaited<ReturnType<typeof runJourney>>;
interface Entry {
  scope: Scope;
  revision: number;
  settingsHash: string;
  controller: AbortController;
  finished: Promise<RunResult>;
  settled: () => Promise<void>;
  steps: Outcome;
}
function authorize(
  identity: Access,
  scope: Scope,
  action: Access["permissions"][number],
) {
  if (
    !Number.isFinite(identity.expiresAt) ||
    identity.expiresAt <= Date.now() ||
    !identity.permissions.includes(action) ||
    identity.customerId !== scope.customerId ||
    identity.projectId !== scope.projectId
  )
    throw new Error("Access denied");
}
const MAX_RUNS_PER_TENANT = 256;
interface TenantState {
  runs: Map<string, Entry>;
  registry: ReturnType<typeof createRunRegistry>;
}
interface SupervisorState {
  tenants: Map<string, TenantState>;
}
// Authentication and approval lookup are supplied by the host, never by a suite.
// Keep this in the trusted supervisor when replacing CI workers or portal adapters.
const supervisors = new WeakMap<object, SupervisorState>();
function tenantBucket(state: SupervisorState, customerId: string): TenantState {
  let bucket = state.tenants.get(customerId);
  if (!bucket) {
    bucket = { runs: new Map(), registry: createRunRegistry() };
    state.tenants.set(customerId, bucket);
  }
  return bucket;
}
export function createRunSupervisor() {
  const handle = Object.freeze({ kind: "run-supervisor" as const });
  supervisors.set(handle, { tenants: new Map() });
  return handle;
}
export function createLocalEngine(
  resolve: (
    scope: Scope,
    suite: string,
    revision: number,
  ) => Approved | undefined,
  bindings: BindingValidator,
  supervisor = createRunSupervisor(),
) {
  const state = supervisors.get(supervisor);
  if (!state) throw new Error("Unknown supervisor");
  const { tenants } = state;
  function entry(identity: Access, id: string, action: "read" | "cancel") {
    const bucket = tenants.get(identity.customerId);
    const e = bucket?.runs.get(id);
    if (!bucket || !e) throw new Error("Access denied");
    authorize(identity, e.scope, action);
    return { bucket, entry: e };
  }
  return {
    async submit(identity: Access, input: unknown) {
      const parsed = request.safeParse(input);
      if (!parsed.success) throw new Error("Invalid submission");
      const { suite, revision, retryKey } = parsed.data;
      const scope = {
        customerId: identity.customerId,
        projectId: identity.projectId,
      };
      authorize(identity, scope, "run");
      const selected = resolve(scope, suite, revision);
      if (!selected) throw new Error("Approval missing");
      authorize(identity, selected.settings.scope, "run");
      const { fixture, origin } = selected;
      const journey = structuredClone(selected.journey);
      const source = toSource(journey);
      if ((journey as { revision: number }).revision !== revision)
        throw new Error("Revision mismatch");
      const ready = await prepareRunSettings(selected.settings, { bindings });
      if (!ready.ok) throw new Error("Invalid or unavailable bindings");
      const { snapshot } = ready;
      authorize(identity, snapshot.scope, "run");
      if (
        snapshot.credentialRefs.length ||
        snapshot.dataRefs.length ||
        snapshot.limits.timeoutMs > 60000 ||
        snapshot.limits.maxRequestsPerSecond > 100 ||
        snapshot.limits.maxConcurrency > 8
      )
        throw new Error("Unsupported local run prerequisites");
      const bucket = tenantBucket(state, scope.customerId);
      const ticket = bucket.registry.submit({
        retryKey: JSON.stringify([scope, retryKey]),
        inputsHash: sha256(
          JSON.stringify([suite, revision, origin, source, snapshot.hash]),
        ),
      });
      if (ticket.status !== "accepted") return ticket;
      if (bucket.runs.size >= MAX_RUNS_PER_TENANT) {
        bucket.registry.forget(ticket.runId);
        throw new Error(
          "Local run capacity reached. Dispose completed runs first.",
        );
      }
      const controller = new AbortController();
      const steps: Outcome = [];
      // Cancellation can end the public outcome before a fixture observes its signal.
      let underlying: Promise<Outcome> | undefined;
      const finished = executeRun(
        [
          {
            id: suite,
            async run({ signal }) {
              underlying = runJourney(
                journey,
                snapshot,
                origin,
                fixture,
                signal,
                (step) => {
                  steps.push(step);
                },
              );
              const result = await underlying;
              if (result.some((s) => s.status === "error"))
                throw new Error("Fixture request failed");
              return result.every((s) => s.status === "passed")
                ? "pass"
                : "fail";
            },
          },
        ],
        { ...snapshot.limits, signal: controller.signal },
      );
      bucket.runs.set(ticket.runId, {
        scope,
        revision,
        settingsHash: snapshot.hash,
        controller,
        finished,
        settled: async () => {
          if (underlying) await Promise.allSettled([underlying]);
        },
        steps,
      });
      return ticket;
    },
    async read(identity: Access, id: string) {
      const { entry: e } = entry(identity, id, "read");
      const result = await e.finished;
      authorize(identity, e.scope, "read");
      return structuredClone({
        version: 1 as const,
        exitCode: exitCodeFor(result.outcome),
        id,
        revision: e.revision,
        settingsHash: e.settingsHash,
        result,
        steps: e.steps,
      });
    },
    async dispose(identity: Access, id: string) {
      const { bucket, entry: e } = entry(identity, id, "cancel");
      await e.finished;
      await e.settled();
      bucket.registry.forget(id);
      bucket.runs.delete(id);
      if (bucket.runs.size === 0 && bucket.registry.size === 0) {
        tenants.delete(e.scope.customerId);
      }
    },
    cancel(identity: Access, id: string) {
      entry(identity, id, "cancel").entry.controller.abort();
    },
  };
}
