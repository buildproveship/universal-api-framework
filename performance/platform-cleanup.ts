import { setTimeout as pause } from "node:timers/promises";
import {
  classifyErrorCategory,
  withErrorCode,
} from "../src/shared/error-code.ts";
import {
  settlementOf,
  withSettlement,
  type CleanupFailure,
  type Settlement,
} from "./settlement.ts";
export type { Settlement, SettlementError } from "./settlement.ts";
import {
  check,
  assertOwned,
  RESOURCE_KINDS,
  type DockerResource,
  type Labels,
} from "./platform-model.ts";
/** Verify ownership before deleting anything, and recheck each resource immediately before removal. */
/** The container fields cleanup reads: ownership labels, the service label and the stop state. */
interface CleanupContainer extends DockerResource {
  Id: string;
  Config: { Labels: Labels };
  State?: { Running: boolean; ExitCode?: number };
}
interface CleanupInventory {
  container: CleanupContainer[];
  network: DockerResource[];
  volume: DockerResource[];
}
export interface CleanupOptions {
  resources: () => Promise<CleanupInventory>;
  json: (args: string[]) => Promise<unknown[]>;
  run: (args: string[], timeout?: number) => Promise<unknown>;
  project: string;
  owner: string;
  requireGraceful?: boolean;
  readStopState?: (id: string) => Promise<unknown>;
  creationOutcomeUncertain?: boolean;
  settleDelay?: () => Promise<unknown>;
}
export async function cleanupOwnedResources({
  resources,
  json,
  run,
  project,
  owner,
  requireGraceful = false,
  readStopState,
  creationOutcomeUncertain = false,
  settleDelay = () => pause(250),
}: CleanupOptions): Promise<Settlement> {
  const deadline = Date.now() + 180000;
  const failures: CleanupFailure[] = [];
  let gracefulStopVerified = false;
  const attempt = async <T>(
    operation: string,
    action: () => Promise<T>,
  ): Promise<T | undefined> => {
    if (Date.now() >= deadline) {
      failures.push({
        operation,
        reason: "cleanup deadline exceeded",
        errorCode: "ERR_CLEANUP_TIMEOUT",
      });
      return undefined;
    }
    try {
      return await action();
    } catch (error) {
      failures.push({
        operation,
        reason: "operation failed or ownership could not be verified",
        errorCode: `ERR_CLEANUP_${classifyErrorCategory(error).toUpperCase()}`,
      });
      return undefined;
    }
  };
  const validateAll = (found: CleanupInventory) => {
    for (const kind of RESOURCE_KINDS)
      for (const resource of found[kind]) assertOwned(resource, project, owner);
    return found;
  };
  let owned = validateAll(await resources());
  const central = owned.container.find(
    (c) => c.Config.Labels["com.docker.compose.service"] === "central",
  );
  if (central) {
    const verified = await attempt("graceful central stop", async () => {
      assertOwned(
        (await json(["container", "inspect", central.Id]))[0] as
          CleanupContainer | undefined,
        project,
        owner,
      );
      await run(["container", "stop", "--time", "45", central.Id], 55000);
      const stopped = (await json(["container", "inspect", central.Id]))[0] as
        CleanupContainer | undefined;
      assertOwned(stopped, project, owner);
      check(stopped?.State && !stopped.State.Running, "Central did not stop");
      return (
        requireGraceful &&
        stopped.State.ExitCode === 0 &&
        (await readStopState?.(central.Id)) === "stopped"
      );
    });
    gracefulStopVerified = verified === true;
  }
  // Every removal is independently re-inspected. A failed stop never prevents
  // disposing other owned resources, and forced cleanup cannot prove gracefulness.
  let stableEmptyObservations = 0;
  for (let pass = 0; pass < 5 && Date.now() < deadline; pass++) {
    for (const kind of RESOURCE_KINDS) {
      for (const resource of owned[kind]) {
        const id = resource.Id ?? resource.Name;
        if (id === undefined) {
          failures.push({
            operation: `${kind} removal`,
            reason: "operation failed or ownership could not be verified",
            errorCode: "ERR_CLEANUP_MISSING_ID",
          });
          continue;
        }
        await attempt(`${kind} removal`, async () => {
          assertOwned(
            (await json([kind, "inspect", id]))[0] as
              DockerResource | undefined,
            project,
            owner,
          );
          await run(
            kind === "container" ? [kind, "rm", "-f", id] : [kind, "rm", id],
          );
        });
      }
    }
    const next = await attempt("resource settlement inspection", async () =>
      validateAll(await resources()),
    );
    if (next) owned = next;
    stableEmptyObservations =
      next && RESOURCE_KINDS.every((kind) => !next[kind].length)
        ? stableEmptyObservations + 1
        : 0;
    if (stableEmptyObservations >= 3 && !creationOutcomeUncertain) {
      return {
        settled: true,
        gracefulStopVerified,
        project,
        cleanupFailures: failures,
        remainingOwnedResources: [],
        creationOutcomeUncertain: false,
      };
    }
    await settleDelay();
  }
  const remainingOwnedResources = RESOURCE_KINDS.flatMap((kind) =>
    owned[kind].map((resource: DockerResource) => ({
      kind,
      id: resource.Id ?? resource.Name,
    })),
  );
  const error = new AggregateError(
    failures.map(
      (failure) => new Error(`${failure.operation}: ${failure.reason}`),
    ),
    "Bounded cleanup could not verify resource settlement",
  );
  throw withSettlement(error, {
    settled: false,
    gracefulStopVerified,
    project,
    cleanupFailures: failures,
    remainingOwnedResources,
    remainingResourcesMayBeStale: true,
    creationOutcomeUncertain,
    stableEmptyObservations,
  });
}

/** Preserve cleanup evidence when startup fails before returning a runtime handle. */
export async function failStartupWithSettlement(
  error: unknown,
  close: () => Promise<Partial<Settlement> | undefined>,
  fallback: {
    project?: string;
    owner?: string;
    creationOutcomeUncertain?: boolean;
  },
  removeTemporary?: () => Promise<void>,
): Promise<never> {
  let result: Partial<Settlement> | undefined, cleanupError: unknown;
  try {
    result = await close();
  } catch (failure) {
    cleanupError = failure;
    result = settlementOf(failure);
  }
  if (removeTemporary) {
    try {
      await removeTemporary();
    } catch (error) {
      cleanupError = new AggregateError(
        [
          ...(cleanupError ? [cleanupError] : []),
          withErrorCode(
            new Error("Runtime temporary directory removal failed"),
            `ERR_CLEANUP_TMP_${classifyErrorCategory(error).toUpperCase()}`,
          ),
        ],
        "Incomplete startup cleanup",
      );
    }
  }
  const input: Partial<Settlement> = result ?? {};
  const identifier = (value: unknown) =>
    typeof value === "string" && /^[a-zA-Z0-9_.:-]{1,160}$/.test(value)
      ? value
      : undefined;
  const settlement: Settlement = {
    settled: input.settled === true,
    gracefulStopVerified: input.gracefulStopVerified === true,
    project: identifier(input.project) ?? identifier(fallback.project),
    owner: identifier(fallback.owner),
    creationOutcomeUncertain:
      input.creationOutcomeUncertain === true ||
      fallback.creationOutcomeUncertain === true,
    remainingOwnedResources: Array.isArray(input.remainingOwnedResources)
      ? input.remainingOwnedResources
          .filter(
            (r) =>
              ["container", "network", "volume"].includes(r.kind) &&
              identifier(r.id),
          )
          .map((r) => ({ kind: r.kind, id: r.id }))
      : [],
    remainingResourcesMayBeStale:
      !result || input.remainingResourcesMayBeStale === true,
    remainingResourcesKnown:
      !!result && Array.isArray(input.remainingOwnedResources),
  };
  const observations = input.stableEmptyObservations;
  if (typeof observations === "number" && Number.isInteger(observations))
    settlement.stableEmptyObservations = observations;
  if (Array.isArray(input.cleanupFailures))
    settlement.cleanupFailureCount = input.cleanupFailures.length;
  if (cleanupError) {
    throw withSettlement(
      new AggregateError(
        [error, cleanupError],
        "Runtime failed and cleanup could not be verified",
      ),
      settlement,
    );
  }
  throw withSettlement(
    error instanceof Error ? error : new Error("Runtime startup failed"),
    settlement,
  );
}
