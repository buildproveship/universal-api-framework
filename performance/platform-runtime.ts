import {
  readFile,
  writeFile,
  mkdtemp,
  rm,
  realpath,
  lstat,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve, isAbsolute } from "node:path";
import { randomUUID } from "node:crypto";
import {
  check,
  assertOwned,
  assertImageId,
  assertLocalContext,
  runtimeConfig,
  makeOverlay,
  validateModel,
  PROJECT,
  RESOURCE_KINDS,
  type DockerContainer,
  type OwnedResources,
  type Labels,
  type DockerResource,
  type ComposeModel,
} from "./platform-model.ts";
import {
  childEnvironment,
  executable,
  verifySource,
} from "./platform-source.ts";
import {
  cleanupOwnedResources,
  failStartupWithSettlement,
} from "./platform-cleanup.ts";
import { settlementOf, withSettlement, type Settlement } from "./settlement.ts";
import { inspectCommand, startCompose, dispose } from "./platform-engine.ts";
export * from "./platform-model.ts";
export * from "./platform-cleanup.ts";
type DockerRun = (args: string[], timeout?: number) => Promise<string>;
type DockerJson = <T = unknown>(args: string[]) => Promise<T>;
import type { PlatformRuntime, PlatformEvidence } from "./platform-evidence.ts";
export type { PlatformRuntime } from "./platform-evidence.ts";
export async function startPlatformRuntime({
  platformRoot,
  image,
  signal,
}: {
  platformRoot?: unknown;
  image?: unknown;
  signal?: AbortSignal;
} = {}): Promise<PlatformRuntime> {
  assertImageId(image);
  check(
    typeof platformRoot === "string" && isAbsolute(platformRoot),
    "An absolute Platform source path is required",
  );
  check(!signal?.aborted, "Runtime start aborted");
  const root = await realpath(resolve(platformRoot));
  const env = childEnvironment(image);
  const [docker, git] = await Promise.all([
    executable("docker"),
    executable("git"),
  ]);
  let cleanupDeadline: number | undefined,
    creationOutcomeUncertain = false;
  const raw = (args: string[], timeout = 20000) =>
    inspectCommand(docker, env, args, timeout, cleanupDeadline);
  const contextName = await raw(["context", "show"]);
  const host = assertLocalContext(
    (
      JSON.parse(await raw(["context", "inspect", contextName])) as Parameters<
        typeof assertLocalContext
      >[0][]
    )[0],
  );
  check(
    (await lstat(host.slice("unix://".length))).isSocket(),
    "Docker endpoint is not a local socket",
  );
  // Freeze the selected endpoint; later context changes cannot redirect commands.
  const run: DockerRun = (args, timeout) =>
    args[1] === "rm" || args[1] === "stop"
      ? dispose(host, args, timeout, cleanupDeadline)
      : raw(["--host", host, ...args], timeout);
  const json: DockerJson = async <T>(args: string[]) =>
    JSON.parse(await run(args)) as T;
  interface ImageInspect {
    Id: string;
    RepoDigests?: string[];
    Config?: { Labels?: Labels };
  }
  const identities = await verifySource(root, git, env);
  const appImage = (await json<ImageInspect[]>(["image", "inspect", image]))[0];
  check(appImage?.Id === image, "Application image mismatch");
  const labels = appImage.Config?.Labels ?? {};
  check(
    labels["releaseready.source.revision"] === runtimeConfig.revision &&
      labels["releaseready.source.tree"] === runtimeConfig.tree &&
      labels["releaseready.package-lock.sha256"] === runtimeConfig.lockSha256,
    "Image source identity labels do not match",
  );
  const mockImage = (
    await json<ImageInspect[]>([
      "image",
      "inspect",
      runtimeConfig.wiremockImage,
    ])
  )[0];
  check(mockImage, "WireMock digest is unavailable locally");
  check(
    mockImage.RepoDigests?.includes(
      runtimeConfig.wiremockImage.replace(":3.13.2@", "@"),
    ),
    "WireMock digest is unavailable locally",
  );
  const owner = randomUUID(),
    project = `rrk6-${owner}`;
  const temporary = await mkdtemp(join(tmpdir(), "rrk6-runtime-"));
  const overlay = join(temporary, "overlay.yaml");
  let began = false,
    healthy = false,
    gracefulStopFailed = false,
    starting = true,
    closed = false;
  let closing: Promise<Settlement> | undefined,
    timer: NodeJS.Timeout | undefined,
    shutdownError: unknown;
  const compose = [
    "compose",
    "--project-name",
    project,
    "--project-directory",
    join(root, "ops/dev"),
    "--env-file",
    "/dev/null",
    "-f",
    join(root, "ops/dev/compose.yaml"),
    "-f",
    overlay,
  ];
  const resources = async (): Promise<OwnedResources> => {
    const found: OwnedResources = { container: [], network: [], volume: [] };
    for (const kind of RESOURCE_KINDS) {
      const args =
        kind === "container" ? ["container", "ls", "-aq"] : [kind, "ls", "-q"];
      const ids = (
        await run([...args, "--filter", `label=${PROJECT}=${project}`])
      )
        .split("\n")
        .filter(Boolean);
      const inspected = ids.length
        ? await json<DockerResource[]>([kind, "inspect", ...ids])
        : [];
      for (const resource of inspected) assertOwned(resource, project, owner);
      (found[kind] as DockerResource[]) = inspected;
    }
    return found;
  };
  const close = (): Promise<Settlement> =>
    (closing ??= (async () => {
      cleanupDeadline = Date.now() + 180000;
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      process.removeListener("SIGINT", onAbort);
      process.removeListener("SIGTERM", onAbort);
      let result: Settlement = {
        settled: true,
        gracefulStopVerified: false,
        project,
        remainingOwnedResources: [],
        creationOutcomeUncertain: false,
      };
      if (began) {
        const readStopState = async (id: string) => {
          const path = join(temporary, "runtime-stop.json");
          await run(["container", "cp", `${id}:/data/runtime-stop.json`, path]);
          const bytes = await readFile(path);
          check(bytes.length <= 65536, "Stop report exceeds bound");
          return (JSON.parse(bytes.toString()) as { state?: unknown }).state;
        };
        result = await cleanupOwnedResources({
          resources,
          json,
          run,
          project,
          owner,
          requireGraceful: healthy,
          readStopState,
          creationOutcomeUncertain,
        });
      }
      if (gracefulStopFailed) result.gracefulStopVerified = false;
      await rm(temporary, { recursive: true, force: true });
      closed = true;
      if (healthy && !result.gracefulStopVerified) {
        throw withSettlement(
          new Error(
            "Owned resources removed, but graceful central exit and stopped report were not proved",
          ),
          result,
        );
      }
      return result;
    })().catch((error: unknown) => {
      // Keep an unsettled runtime retryable instead of caching a rejected close forever.
      if (healthy && !settlementOf(error)?.gracefulStopVerified)
        gracefulStopFailed = true;
      if (!closed) closing = undefined;
      throw error;
    }));
  function onAbort() {
    shutdownError = new Error("Runtime interrupted or lifetime exceeded");
    // Await the bounded Compose creation before enumerating resources for cleanup.
    if (!starting)
      void close().catch((error: unknown) => {
        shutdownError = error;
      });
  }
  try {
    await writeFile(overlay, makeOverlay(owner), { mode: 0o600 });
    validateModel(
      await json<ComposeModel>([...compose, "config", "--format", "json"]),
      {
        image,
        owner,
        platformRoot: root,
      },
    );
    check(!signal?.aborted, "Runtime start aborted");
    signal?.addEventListener("abort", onAbort, { once: true });
    process.once("SIGINT", onAbort);
    process.once("SIGTERM", onAbort);
    timer = setTimeout(onAbort, runtimeConfig.lifetimeSeconds * 1000);
    timer.unref();
    const existing = await resources();
    check(
      RESOURCE_KINDS.every((kind) => !existing[kind].length),
      "Runtime project already exists",
    );
    // Compose start is bounded. Do not start cleanup concurrently with an in-flight creation.
    began = true;
    try {
      await startCompose({
        docker,
        env,
        host,
        directory: join(root, "ops/dev"),
        overlay,
        project,
        temporary,
      });
    } catch (error) {
      creationOutcomeUncertain = true;
      throw error;
    }
    healthy = true;
    starting = false;
    check(
      !shutdownError && !signal?.aborted,
      "Runtime interrupted during startup",
    );
    const owned = await resources();
    const ingress = owned.container.find(
      (c) => c.Config.Labels["com.docker.compose.service"] === "ingress",
    );
    const publications = ingress?.NetworkSettings.Ports?.["33336/tcp"];
    const publication =
      publications?.length === 1 ? publications[0] : undefined;
    check(
      publication?.HostIp === "127.0.0.1",
      "Unsafe actual ingress publication",
    );
    const port = Number(publication.HostPort);
    check(
      Number.isInteger(port) &&
        port > 1024 &&
        port <= 65535 &&
        ![33336, 38089].includes(port),
      "Unsafe actual ingress port",
    );
    const baseUrl = `http://127.0.0.1:${port}`;
    const evidence = async (): Promise<PlatformEvidence> => {
      check(
        !closed && !shutdownError && !closing,
        "Runtime is no longer available",
      );
      const actual = await resources();
      check(
        actual.container.length === 4 &&
          actual.network.length === 2 &&
          actual.volume.length === 1,
        "Incomplete runtime resources",
      );
      const services: Partial<Record<string, DockerContainer>> =
        Object.fromEntries(
          actual.container.map((c) => [
            c.Config.Labels["com.docker.compose.service"] ?? "",
            c,
          ]),
        );
      const { ingress: ingressService, central, wiremock, gateway } = services;
      check(
        ingressService && central && wiremock && gateway,
        "Incomplete runtime resources",
      );
      for (const [name, c] of Object.entries(services))
        check(
          c?.State.Running &&
            c.Image === (name === "wiremock" ? mockImage.Id : image),
          "Actual image or running state mismatch",
        );
      const currentPorts = ingressService.NetworkSettings.Ports?.["33336/tcp"];
      check(
        currentPorts?.length === 1 &&
          currentPorts[0]?.HostIp === "127.0.0.1" &&
          Number(currentPorts[0].HostPort) === port,
        "Actual endpoint changed",
      );
      for (const service of [central, wiremock, gateway])
        check(
          !Object.values(service.NetworkSettings.Ports ?? {}).some(
            (bindings) => bindings?.length,
          ),
          "Unexpected actual publication",
        );
      const dev = actual.network.find(
        (n) => n.Labels["com.docker.compose.network"] === "dev",
      );
      check(
        dev?.Internal === true && dev.Driver === "bridge",
        "Actual Dev network is not internal",
      );
      for (const service of [central, wiremock])
        check(
          service.HostConfig.NetworkMode === `container:${gateway.Id}`,
          "Actual namespace is not isolated",
        );
      check(
        Object.keys(gateway.NetworkSettings.Networks).length === 1 &&
          gateway.NetworkSettings.Networks[dev.Name],
        "Gateway attached to unexpected networks",
      );
      const mapping = wiremock.Mounts.filter(
        (m) => m.Destination === "/home/wiremock/mappings",
      );
      check(
        mapping.length === 1 &&
          mapping[0]?.Source === join(root, "ops/dev/wiremock/mappings") &&
          mapping[0].RW === false,
        "Actual mapping mount mismatch",
      );
      const script = `const fs=require('node:fs');(async()=>{const routes=fs.readFileSync('/proc/net/route','utf8').trim().split('\\n').slice(1);const noDefaultRoute=!routes.some(l=>l.trim().split(/\\s+/)[1]==='00000000');const count=await fetch('http://127.0.0.1:38089/__admin/requests/count',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({method:'GET',url:'/dev/identity/developer-a'})}).then(r=>{if(!r.ok)throw Error();return r.json()});const unmatched=await fetch('http://127.0.0.1:38089/__admin/requests/unmatched').then(r=>{if(!r.ok)throw Error();return r.json()});console.log(JSON.stringify({noDefaultRoute,matchedLoginRequests:count.count,unmatchedRequests:unmatched.requests.length}));})().catch(()=>process.exitCode=1)`;
      const aggregates = JSON.parse(
        await run(["exec", central.Id, "node", "-e", script]),
      ) as Pick<
        PlatformEvidence,
        "noDefaultRoute" | "matchedLoginRequests" | "unmatchedRequests"
      >;
      check(
        aggregates.noDefaultRoute &&
          Number.isInteger(aggregates.matchedLoginRequests) &&
          aggregates.unmatchedRequests === 0,
        "Runtime isolation or mock matching failed",
      );
      return {
        project,
        baseUrl,
        image,
        source: {
          revision: runtimeConfig.revision,
          tree: runtimeConfig.tree,
          lockSha256: runtimeConfig.lockSha256,
        },
        wiremockImage: runtimeConfig.wiremockImage,
        wiremockImageId: mockImage.Id,
        mappings: identities,
        ...aggregates,
      };
    };
    // Startup may have no login requests yet; the caller must require a positive count after workload.
    await evidence();
    return { baseUrl, evidence, close };
  } catch (error) {
    starting = false;
    return failStartupWithSettlement(
      error,
      close,
      {
        project,
        owner,
        creationOutcomeUncertain,
      },
      () => rm(temporary, { recursive: true, force: true }),
    );
  }
}
