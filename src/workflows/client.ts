import createClient from "openapi-fetch";
import {
  approveRequest,
  type RunSettingsSnapshot,
  type HttpMethod,
} from "../run-settings/index.js";
import { createRateLimiter } from "../run-lifecycle/rate-limit.js";

// This transport handles only approved loopback reads. Hosted adapters must provide separate DNS pinning.
export function localClient<Paths extends object>(
  snapshot: RunSettingsSnapshot,
  origin: string,
) {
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
  const limiter = createRateLimiter(pinned.limits.maxRequestsPerSecond);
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
      const signal = AbortSignal.any([
        request.signal,
        AbortSignal.timeout(Math.min(pinned.limits.timeoutMs, 30000)),
      ]);
      await limiter.acquire();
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
  const GET: typeof client.GET = (path, ...options) => {
    const [option] = options;
    if (
      option &&
      Object.keys(option).some((k) => !["params", "signal"].includes(k))
    )
      throw new Error("Unsupported request option");
    return client.GET(path, ...options);
  };
  return { GET };
}
