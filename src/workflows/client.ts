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
  const { maxConcurrency } = pinned.limits;
  if (!Number.isSafeInteger(maxConcurrency) || maxConcurrency < 1)
    throw new RangeError("Invalid concurrency");
  let active = 0;
  const queue: (() => void)[] = [];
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

    if (active >= maxConcurrency) {
      if (queue.length >= 256) throw new Error("Request queue full");
      await new Promise<void>((resolve) => queue.push(resolve));
    } else active++;
    try {
      return await client.GET(path, ...options);
    } finally {
      const next = queue.shift();
      if (next) next();
      else active--;
    }
  };
  return { GET };
}
