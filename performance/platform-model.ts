import { readFile } from "node:fs/promises";
import { join } from "node:path";
interface RuntimeConfig {
  revision: string;
  tree: string;
  lockSha256: string;
  wiremockImage: string;
  startupSeconds: number;
  lifetimeSeconds: number;
}
export type Labels = Record<string, string>;
/** Fields this module reads from untrusted `docker inspect` output. */
export interface DockerResource {
  Id?: string;
  Name?: string;
  Labels?: Labels;
  Config?: { Labels?: Labels };
}
interface PortBinding {
  HostIp: string;
  HostPort: string;
}
export interface DockerContainer extends DockerResource {
  Id: string;
  Image: string;
  Config: { Labels: Labels };
  State: { Running: boolean; ExitCode: number };
  NetworkSettings: {
    Ports?: Record<string, PortBinding[] | null>;
    Networks: Record<string, unknown>;
  };
  HostConfig: { NetworkMode: string };
  Mounts: { Destination: string; Source: string; RW?: boolean }[];
}
interface DockerNetwork extends DockerResource {
  Name: string;
  Labels: Labels;
  Internal: boolean;
  Driver: string;
}
export interface OwnedResources {
  container: DockerContainer[];
  network: DockerNetwork[];
  volume: DockerResource[];
}
type ResourceKind = keyof OwnedResources;
export const RESOURCE_KINDS: readonly ResourceKind[] = [
  "container",
  "network",
  "volume",
];
/** Fields this module reads from untrusted `docker compose config --format json` output. */
interface ComposeService {
  labels?: Labels;
  pull_policy?: string;
  image?: string;
  read_only?: boolean;
  privileged?: boolean;
  build?: unknown;
  devices?: unknown[];
  cap_add?: unknown[];
  cap_drop?: string[];
  security_opt?: string[];
  env_file?: unknown;
  secrets?: unknown[];
  external_links?: unknown[];
  environment?: Record<string, string>;
  network_mode?: string;
  networks?: Record<string, unknown>;
  ports?: { host_ip?: string; published?: string | number; target?: number }[];
  volumes?: {
    type?: string;
    source?: string;
    target?: string;
    read_only?: boolean;
  }[];
}
export interface ComposeModel {
  services?: Record<string, ComposeService>;
  networks?: Record<
    string,
    { labels?: Labels; external?: boolean; internal?: boolean }
  >;
  volumes?: Record<string, { labels?: Labels; external?: boolean }>;
}
export const runtimeConfig: Readonly<RuntimeConfig> = Object.freeze(
  JSON.parse(
    await readFile(
      new URL("./config/platform-runtime.json", import.meta.url),
      "utf8",
    ),
  ) as RuntimeConfig,
);
const OWNER = "releaseready.performance.owner";
export const PROJECT = "com.docker.compose.project";
export function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
check(
  Number.isInteger(runtimeConfig.startupSeconds) &&
    runtimeConfig.startupSeconds > 0 &&
    runtimeConfig.startupSeconds <= 120,
  "Invalid startup bound",
);
check(
  Number.isInteger(runtimeConfig.lifetimeSeconds) &&
    runtimeConfig.lifetimeSeconds > runtimeConfig.startupSeconds &&
    runtimeConfig.lifetimeSeconds <= 600,
  "Invalid lifetime bound",
);
const same = (a: object, b: object) =>
  JSON.stringify(Object.entries(a).sort()) ===
  JSON.stringify(Object.entries(b).sort());
export function assertImageId(image: unknown): asserts image is string {
  check(
    typeof image === "string" && /^sha256:[a-f0-9]{64}$/.test(image),
    "An immutable local image ID is required",
  );
}
export function assertLocalContext(
  context: { Endpoints?: { docker?: { Host?: unknown } } } | undefined,
): string {
  const host = context?.Endpoints?.docker?.Host;
  check(
    typeof host === "string" &&
      host.startsWith("unix:///") &&
      !host.includes("\n"),
    "Only a local Unix Docker context is permitted",
  );
  return host;
}
export function assertOwned(
  resource: DockerResource | undefined,
  project: string,
  owner: string,
): void {
  const labels = resource?.Config?.Labels ?? resource?.Labels ?? {};
  check(
    labels[OWNER] === owner && labels[PROJECT] === project,
    "Refusing a foreign Docker resource",
  );
}
export function makeOverlay(owner: string): string {
  check(/^[a-zA-Z0-9-]+$/.test(owner), "Invalid owner");
  const labels = `labels: { ${OWNER}: ${owner} }`;
  return `services:\n  gateway:\n    ${labels}\n  ingress:\n    ${labels}\n    ports: !override ["127.0.0.1:0:33336"]\n  wiremock:\n    ${labels}\n  central:\n    ${labels}\n    environment: !override\n      NODE_ENV: development\n      RR_ENVIRONMENT: dev\n      PLAYWRIGHT_BROWSERS_PATH: /ms-playwright\nnetworks:\n  dev:\n    ${labels}\n  ingress:\n    ${labels}\nvolumes:\n  data:\n    ${labels}\n`;
}
export function validateModel(
  model: ComposeModel,
  {
    image,
    owner,
    platformRoot,
  }: { image: string; owner: string; platformRoot: string },
): void {
  const services = model.services ?? {};
  const networks = model.networks ?? {};
  const volumes = model.volumes ?? {};
  check(
    Object.keys(services).sort().join(",") ===
      "central,gateway,ingress,wiremock",
    "Unexpected services",
  );
  check(
    Object.keys(networks).sort().join(",") === "dev,ingress" &&
      Object.keys(volumes).join(",") === "data",
    "Unexpected resources",
  );
  for (const [name, service] of Object.entries(services)) {
    check(
      service.labels?.[OWNER] === owner && service.pull_policy === "never",
      "Unowned service or image pull",
    );
    check(
      service.image ===
        (name === "wiremock" ? runtimeConfig.wiremockImage : image),
      "Unexpected image",
    );
    check(
      service.read_only &&
        !service.privileged &&
        !service.build &&
        !service.devices?.length &&
        !service.cap_add?.length &&
        service.cap_drop?.includes("ALL") &&
        service.security_opt?.includes("no-new-privileges:true"),
      "Unsafe service privileges",
    );
    check(
      !service.env_file &&
        !service.secrets?.length &&
        !service.external_links?.length,
      "Unexpected external configuration",
    );
    if (name !== "central")
      check(
        !Object.keys(service.environment ?? {}).length,
        "Unexpected service environment",
      );
    if (name !== "ingress")
      check(!service.ports?.length, "Unexpected host publication");
    if (["central", "wiremock"].includes(name))
      check(
        service.network_mode === "service:gateway" && !service.networks,
        "App namespace is not private",
      );
    else
      check(
        !service.network_mode &&
          Object.keys(service.networks ?? {})
            .sort()
            .join(",") === (name === "gateway" ? "dev" : "dev,ingress"),
        "Unexpected service networks",
      );
    if (["gateway", "ingress"].includes(name))
      check(!service.volumes?.length, "Unexpected bind mounts");
  }
  const { ingress, central, wiremock } = services;
  check(ingress && central && wiremock && networks.dev, "Unexpected services");
  const ports = ingress.ports;
  check(
    ports?.length === 1 &&
      ports[0]?.host_ip === "127.0.0.1" &&
      String(ports[0].published) === "0" &&
      ports[0].target === 33336,
    "Publication must use a random loopback port",
  );
  check(
    same(central.environment ?? {}, {
      NODE_ENV: "development",
      RR_ENVIRONMENT: "dev",
      PLAYWRIGHT_BROWSERS_PATH: "/ms-playwright",
    }),
    "Central environment was not replaced",
  );
  const mounts = wiremock.volumes;
  check(
    mounts?.length === 1 &&
      mounts[0]?.type === "bind" &&
      mounts[0].source === join(platformRoot, "ops/dev/wiremock/mappings") &&
      mounts[0].target === "/home/wiremock/mappings" &&
      mounts[0].read_only,
    "Unexpected mapping mount",
  );
  const data = central.volumes;
  check(
    data?.length === 2 &&
      data.some(
        (v) =>
          v.type === "volume" && v.source === "data" && v.target === "/data",
      ) &&
      data.some(
        (v) =>
          v.type === "bind" &&
          v.source === "/dev/null" &&
          v.target === "/etc/code-quality/config.json" &&
          v.read_only,
      ),
    "Unexpected data mount",
  );
  for (const resource of [
    ...Object.values(networks),
    ...Object.values(volumes),
  ])
    check(
      resource.labels?.[OWNER] === owner && !resource.external,
      "Foreign resource reference",
    );
  check(networks.dev.internal === true, "Dev network must be internal");
}
