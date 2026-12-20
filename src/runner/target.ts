// The runner's safe-target rule. A loopback target needs no opt-in. Any other target must use https and its host must
// be listed exactly in BPS_ALLOWED_TARGET_HOSTS (deprecated alias: RR_ALLOWED_TARGET_HOSTS; comma-separated, empty by
// default, no wildcards).
import { parseExactOrigin, LOOPBACK_HOSTS } from "../net/origin-policy.js";
import { readRunnerSetting, type RunnerEnv } from "./env.js";

export class RunnerConfigError extends Error {
  override readonly name = "RunnerConfigError";
}

function parseAllowedHosts(value: string | undefined): readonly string[] {
  const hosts = (value ?? "")
    .split(",")
    .map((host) => host.trim().toLowerCase())
    .filter((host) => host !== "");
  if (hosts.some((host) => host.includes("*"))) {
    throw new RunnerConfigError(
      "BPS_ALLOWED_TARGET_HOSTS (deprecated alias: RR_ALLOWED_TARGET_HOSTS) must list exact hostnames: a wildcard is refused.",
    );
  }
  return hosts;
}

function parseTarget(value: string | undefined): URL {
  if (value === undefined || value === "") {
    throw new RunnerConfigError(
      "BPS_BASE_URL (deprecated alias: RR_BASE_URL) must be set.",
    );
  }
  const target = parseExactOrigin(value, { requirePlainOrigin: false });
  if (!target) {
    try {
      const parsed = new URL(value);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        throw new RunnerConfigError(
          "BPS_BASE_URL must be an http or https URL.",
        );
      }
      if (parsed.username !== "" || parsed.password !== "") {
        throw new RunnerConfigError(
          "BPS_BASE_URL must not contain credentials.",
        );
      }
    } catch (error) {
      if (error instanceof RunnerConfigError) throw error;
      throw new RunnerConfigError("BPS_BASE_URL is not a valid URL.");
    }
    throw new RunnerConfigError("BPS_BASE_URL is not a valid URL.");
  }
  if (target.search || target.hash)
    throw new RunnerConfigError(
      "BPS_BASE_URL must not contain a query or fragment.",
    );
  return target;
}

/** Returns the target URL when the run may reach it; throws RunnerConfigError otherwise. */
export function resolveRunnerTarget(env: RunnerEnv): URL {
  const baseUrl = readRunnerSetting(env, "BPS_BASE_URL", "RR_BASE_URL");
  const allowedHostsValue = readRunnerSetting(
    env,
    "BPS_ALLOWED_TARGET_HOSTS",
    "RR_ALLOWED_TARGET_HOSTS",
  );
  const target = parseTarget(baseUrl.value);
  const allowedHosts = parseAllowedHosts(allowedHostsValue.value);
  if (LOOPBACK_HOSTS.has(target.hostname)) {
    return target;
  }
  if (target.protocol !== "https:") {
    throw new RunnerConfigError(
      "A non-loopback target must use https; BPS_BASE_URL is refused.",
    );
  }
  if (!allowedHosts.includes(target.hostname)) {
    throw new RunnerConfigError(
      "The target host is not listed in BPS_ALLOWED_TARGET_HOSTS (deprecated alias: RR_ALLOWED_TARGET_HOSTS); it is refused.",
    );
  }
  return target;
}
