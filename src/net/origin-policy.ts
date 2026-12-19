export const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]"]);
const LOOPBACK_IP_HOSTS = new Set(["127.0.0.1", "[::1]"]);

export interface ExactOriginOptions {
  readonly protocols?: readonly ("http:" | "https:")[];
  readonly loopback?: "any" | "ip-only" | "ipv4-only" | "allow-remote";
  readonly requirePlainOrigin?: boolean;
}

/**
 * Parse and validate an exact HTTP(S) origin with no credentials, rejecting
 * malformed ports (e.g. `:99999`) that regex checks let through.
 */
export function parseExactOrigin(
  value: string,
  options: ExactOriginOptions = {},
): URL | undefined {
  const protocols = options.protocols ?? ["http:", "https:"];
  const loopback = options.loopback ?? "allow-remote";
  const requirePlainOrigin = options.requirePlainOrigin ?? true;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return undefined;
  }
  if (!protocols.includes(url.protocol as "http:" | "https:")) return undefined;
  if (url.username !== "" || url.password !== "") return undefined;
  if (requirePlainOrigin && url.origin !== value) return undefined;
  if (loopback === "any" && !LOOPBACK_HOSTS.has(url.hostname)) return undefined;
  if (loopback === "ip-only" && !LOOPBACK_IP_HOSTS.has(url.hostname))
    return undefined;
  if (loopback === "ipv4-only" && url.hostname !== "127.0.0.1")
    return undefined;
  return url;
}
