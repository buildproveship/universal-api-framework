import { join } from "node:path";
import {
  check,
  runtimeConfig,
  type DockerContainer,
  type OwnedResources,
} from "./platform-model.ts";
import type { PlatformEvidence } from "./platform-evidence.ts";

function buildIsolationProbeScript(): string {
  return `const fs=require('node:fs');(async()=>{const routes=fs.readFileSync('/proc/net/route','utf8').trim().split('\\n').slice(1);const noDefaultRoute=!routes.some(l=>l.trim().split(/\\s+/)[1]==='00000000');const count=await fetch('http://127.0.0.1:38089/__admin/requests/count',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({method:'GET',url:'/dev/identity/developer-a'})}).then(r=>{if(!r.ok)throw Error();return r.json()});const unmatched=await fetch('http://127.0.0.1:38089/__admin/requests/unmatched').then(r=>{if(!r.ok)throw Error();return r.json()});process.stdout.write(JSON.stringify({noDefaultRoute,matchedLoginRequests:count.count,unmatchedRequests:unmatched.requests.length})+'\\n');})().catch(()=>process.exitCode=1)`;
}

export async function verifyRuntimeEvidence(input: {
  readonly actual: OwnedResources;
  readonly root: string;
  readonly image: string;
  readonly mockImageId: string;
  readonly port: number;
  readonly run: (args: string[], timeout?: number) => Promise<string>;
}): Promise<
  Pick<
    PlatformEvidence,
    "noDefaultRoute" | "matchedLoginRequests" | "unmatchedRequests"
  >
> {
  const { actual, root, image, mockImageId, port, run } = input;
  check(
    actual.container.length === 4 &&
      actual.network.length === 2 &&
      actual.volume.length === 1,
    "Incomplete runtime resources",
  );
  const services: Partial<Record<string, DockerContainer>> = Object.fromEntries(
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
        c.Image === (name === "wiremock" ? mockImageId : image),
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
  const aggregates = JSON.parse(
    await run(["exec", central.Id, "node", "-e", buildIsolationProbeScript()]),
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
  return aggregates;
}

export function platformSourceMetadata() {
  return {
    revision: runtimeConfig.revision,
    tree: runtimeConfig.tree,
    lockSha256: runtimeConfig.lockSha256,
  };
}
