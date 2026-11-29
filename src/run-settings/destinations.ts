import type { HttpMethod, RunSettingsSnapshot } from "./types.js";

export type RequestDecision =
  | { readonly allowed: true }
  | { readonly allowed: false; readonly reason: string };

/**
 * Check a request, or a redirect location, against the snapshot's approved destinations before it
 * is sent. Only the snapshot grants approval; servers named by an imported specification never do.
 */
export function approveRequest(
  snapshot: RunSettingsSnapshot,
  request: { readonly url: string; readonly method: HttpMethod },
): RequestDecision {
  let target: URL;
  try {
    target = new URL(request.url);
  } catch {
    return { allowed: false, reason: "The destination is not a valid URL." };
  }
  if (target.username !== "" || target.password !== "") {
    return {
      allowed: false,
      reason: "Credentials in a URL are not permitted.",
    };
  }
  const destination = snapshot.destinations.find(
    (d) => d.origin === target.origin,
  );
  if (destination === undefined)
    return {
      allowed: false,
      reason: "The destination is not approved for this run.",
    };
  if (!destination.methods.includes(request.method)) {
    return {
      allowed: false,
      reason: "The method is not approved for this destination.",
    };
  }
  return { allowed: true };
}
