// A fetch that reaches only a profile's approved origin with its allowed methods, never follows redirects and times
// out. Every check runs before a request is sent. Pass it as `fetch` to a generated client.
import { parseExactOrigin } from "../net/origin-policy.js";
import type { Profile } from "./profiles.js";

const REQUEST_TIMEOUT_MS = 10_000;

export function createProfileFetch(
  profile: Profile,
): (input: string | Request | URL, init?: RequestInit) => Promise<Response> {
  return async (input, init = {}) => {
    let target: URL;
    try {
      target = new URL(input instanceof Request ? input.url : input);
    } catch {
      return Promise.reject(new TypeError("Blocked: invalid target URL."));
    }
    const parsed = parseExactOrigin(target.href, {
      requirePlainOrigin: false,
    });
    if (parsed?.origin !== profile.origin) {
      return Promise.reject(
        new TypeError(
          `Blocked: ${target.origin} is not the approved origin for profile ${profile.name}.`,
        ),
      );
    }
    const request = new Request(
      input instanceof Request ? input : target,
      init,
    );
    const method = request.method.toUpperCase();
    if (!profile.allowedMethods.includes(method)) {
      return Promise.reject(
        new TypeError(
          `Blocked: method ${method} is not allowed for profile ${profile.name}.`,
        ),
      );
    }
    return fetch(request, {
      redirect: "error",
      signal: AbortSignal.any([
        request.signal,
        AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      ]),
    });
  };
}
