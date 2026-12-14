import createClient, { type Client } from "openapi-fetch";
import {
  approveRequest,
  type RunSettingsSnapshot,
  type HttpMethod,
} from "../run-settings/index.js";
import { admission } from "./admission.js";

// This transport handles only approved loopback reads. Hosted adapters must provide separate DNS pinning.
export function localClient<Paths extends object>(
  snapshot: RunSettingsSnapshot,
  origin: string,
): Pick<Client<Paths>, "GET"> {
  const pinned = structuredClone(snapshot);
  const url = new URL(origin);
  if (
    !pinned.customerExecutionApproved ||
    pinned.environment !== "nonproduction" ||
    url.origin !== origin ||
    !["http:", "https:"].includes(url.protocol) ||
    !["127.0.0.1", "[::1]"].includes(url.hostname) ||
    !pinned.destinations.some((d) => d.origin === origin)
  )
    throw new Error("Unapproved local origin");
  const limits = admission(
    pinned.limits.maxConcurrency,
    pinned.limits.maxRequestsPerSecond,
  );
  const client = createClient<Paths>({
    baseUrl: origin,
    fetch: async (request) => {
      const target = new URL(request.url);
      if (
        target.origin !== origin ||
        !["GET", "HEAD"].includes(request.method) ||
        !approveRequest(pinned, {
          url: target.href,
          method: request.method as HttpMethod,
        }).allowed
      )
        throw new Error("Request refused");
      const signal = request.signal;
      signal.throwIfAborted();
      return fetch(target, {
        method: request.method,
        signal,
        redirect: "error",
        credentials: "omit",
        headers: { accept: "application/json" },
      });
    },
  });
  const GET: typeof client.GET = async (path, ...options) => {
    const [option] = options;
    if (
      option &&
      Object.keys(option).some((k) => !["params", "signal"].includes(k))
    )
      throw new Error("Unsupported request option");
    if (
      option?.params &&
      typeof option.params === "object" &&
      ("header" in option.params || "cookie" in option.params)
    )
      throw new Error("Header and cookie parameters are unsupported");

    const deadline = AbortSignal.timeout(
      Math.min(pinned.limits.timeoutMs, 30000),
    );
    const signal = option?.signal
      ? AbortSignal.any([option.signal, deadline])
      : deadline;
    await limits.acquire(signal);
    try {
      signal.throwIfAborted();
      const init = [{ ...option, signal }] as typeof options;
      return await client.GET(path, ...init);
    } finally {
      limits.release();
    }
  };
  return { GET };
}

// The caller owns transport and credential resolution. No replay after uncertain delivery.
export function pinnedOperation(
  contract: {
    hash: string;
    versions: readonly string[];
    origin: string;
    method: HttpMethod;
    path: string;
    credential: string;
  },
  snapshot: RunSettingsSnapshot,
) {
  const policy = structuredClone(contract),
    settings = structuredClone(snapshot);
  return async (
    client: { version: string; hash: string },
    dispatch: (request: {
      url: string;
      method: HttpMethod;
      credential: string;
    }) => Promise<number>,
  ) => {
    const { origin, path, method, credential } = policy;
    const url = origin + path;
    if (
      !settings.customerExecutionApproved ||
      settings.environment !== "nonproduction" ||
      !/^[a-f0-9]{64}$/.test(policy.hash) ||
      client.hash !== policy.hash ||
      !policy.versions.includes(client.version) ||
      !/^\/[\w/-]*$/.test(path) ||
      path.includes("//") ||
      !/^https?:\/\/(127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin) ||
      !approveRequest(settings, { url, method }).allowed ||
      !settings.credentialRefs.some(
        (r) =>
          r.name === credential &&
          r.scope.customerId === settings.scope.customerId &&
          r.scope.projectId === settings.scope.projectId,
      )
    )
      throw new Error("Unsupported operation");
    try {
      const status = await dispatch({ url, method, credential });
      if (Number.isInteger(status) && status >= 100 && status <= 599)
        return { status };
    } catch {
      // Errors may contain customer credentials.
    }
    return { status: "uncertain" } as const;
  };
}
