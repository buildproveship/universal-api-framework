// Test classification: unit
// Review status: Not Reviewed
// Evidence: synthetic
// Scope: the runner's target allow-list (BPS_BASE_URL, BPS_ALLOWED_TARGET_HOSTS, with deprecated RR_* fallback) accepts loopback by default and a non-loopback host only when it is listed exactly and uses https; it makes no network request.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readRunnerSetting } from "../src/runner/env.js";
import {
  resolveRunnerTarget,
  RunnerConfigError,
} from "../src/runner/target.js";

const UAT = "https://d111111abcdef8.cloudfront.net";

describe("Given the runner target configuration", () => {
  it("When BPS_BASE_URL and RR_BASE_URL are missing, then it is a config error naming both", () => {
    assert.throws(
      () => resolveRunnerTarget({}),
      (error: unknown) =>
        error instanceof RunnerConfigError &&
        error.message.includes("BPS_BASE_URL") &&
        error.message.includes("RR_BASE_URL"),
    );
  });

  it("When BPS_* is unset, then deprecated RR_* aliases work and BPS_* (including empty) takes precedence", () => {
    assert.equal(
      resolveRunnerTarget({
        RR_BASE_URL: UAT,
        RR_ALLOWED_TARGET_HOSTS: "d111111abcdef8.cloudfront.net",
      }).origin,
      UAT,
    );
    assert.equal(
      resolveRunnerTarget({
        BPS_BASE_URL: "http://127.0.0.1:9090",
        RR_BASE_URL: UAT,
      }).origin,
      "http://127.0.0.1:9090",
    );
    // Explicit empty BPS_ALLOWED_TARGET_HOSTS must fail closed and never fall back to RR_ALLOWED_TARGET_HOSTS.
    assert.deepEqual(
      readRunnerSetting(
        {
          BPS_ALLOWED_TARGET_HOSTS: "",
          RR_ALLOWED_TARGET_HOSTS: "staging.internal.example",
        },
        "BPS_ALLOWED_TARGET_HOSTS",
        "RR_ALLOWED_TARGET_HOSTS",
      ),
      { value: "", deprecatedKey: undefined },
    );
    assert.throws(
      () =>
        resolveRunnerTarget({
          BPS_BASE_URL: "https://staging.internal.example",
          BPS_ALLOWED_TARGET_HOSTS: "",
          RR_ALLOWED_TARGET_HOSTS: "staging.internal.example",
        }),
      RunnerConfigError,
    );
    assert.equal(
      resolveRunnerTarget({
        BPS_BASE_URL: "http://127.0.0.1:9090",
        BPS_ALLOWED_TARGET_HOSTS: "",
        RR_ALLOWED_TARGET_HOSTS: "staging.internal.example",
      }).origin,
      "http://127.0.0.1:9090",
    );
    // Explicit empty BPS_BASE_URL must fail closed and never fall back to RR_BASE_URL.
    assert.deepEqual(
      readRunnerSetting(
        { BPS_BASE_URL: "", RR_BASE_URL: "http://127.0.0.1:9090" },
        "BPS_BASE_URL",
        "RR_BASE_URL",
      ),
      { value: "", deprecatedKey: undefined },
    );
    assert.throws(
      () =>
        resolveRunnerTarget({
          BPS_BASE_URL: "",
          RR_BASE_URL: "http://127.0.0.1:9090",
        }),
      RunnerConfigError,
    );
    // Explicit empty deprecated RR_* alias is treated as unset without emitting a deprecation warning.
    assert.deepEqual(
      readRunnerSetting(
        { RR_ALLOWED_TARGET_HOSTS: "" },
        "BPS_ALLOWED_TARGET_HOSTS",
        "RR_ALLOWED_TARGET_HOSTS",
      ),
      { value: undefined, deprecatedKey: undefined },
    );
    // Non-empty whitespace BPS_ALLOWED_TARGET_HOSTS must override RR_ALLOWED_TARGET_HOSTS instead of falling back.
    assert.throws(
      () =>
        resolveRunnerTarget({
          BPS_BASE_URL: UAT,
          BPS_ALLOWED_TARGET_HOSTS: " , ",
          RR_ALLOWED_TARGET_HOSTS: "d111111abcdef8.cloudfront.net",
        }),
      RunnerConfigError,
    );
    // Prototype keys must be ignored by readRunnerSetting.
    const inherited = Object.create({
      BPS_BASE_URL: "http://127.0.0.1:9090",
    }) as Record<string, string | undefined>;
    assert.deepEqual(
      readRunnerSetting(inherited, "BPS_BASE_URL", "RR_BASE_URL"),
      { value: undefined, deprecatedKey: undefined },
    );
  });

  it("When the target is loopback and the allow-list is empty, then it is allowed", () => {
    for (const url of [
      "http://127.0.0.1:8080",
      "http://localhost:3000",
      "http://[::1]:3000",
      "https://127.0.0.1:8443",
    ]) {
      assert.equal(
        resolveRunnerTarget({ BPS_BASE_URL: url }).hostname,
        new URL(url).hostname,
      );
    }
  });

  it("When a non-loopback host is listed exactly and uses https, then it is allowed", () => {
    const target = resolveRunnerTarget({
      BPS_BASE_URL: `${UAT}/api`,
      BPS_ALLOWED_TARGET_HOSTS:
        "other.example.test, d111111abcdef8.cloudfront.net",
    });

    assert.equal(target.origin, UAT);
  });

  it("When a non-loopback host is not listed, then it is refused", () => {
    assert.throws(
      () =>
        resolveRunnerTarget({
          BPS_BASE_URL: UAT,
          BPS_ALLOWED_TARGET_HOSTS: "other.example.test",
        }),
      RunnerConfigError,
    );
  });

  it("When a non-loopback host is used with an empty allow-list, then it is refused", () => {
    assert.throws(
      () => resolveRunnerTarget({ BPS_BASE_URL: UAT }),
      /BPS_ALLOWED_TARGET_HOSTS.*RR_ALLOWED_TARGET_HOSTS/,
    );
    assert.throws(
      () =>
        resolveRunnerTarget({
          BPS_BASE_URL: UAT,
          BPS_ALLOWED_TARGET_HOSTS: " , ",
        }),
      RunnerConfigError,
    );
  });

  it("When a listed non-loopback host uses http, then it is refused", () => {
    assert.throws(
      () =>
        resolveRunnerTarget({
          BPS_BASE_URL: "http://d111111abcdef8.cloudfront.net",
          BPS_ALLOWED_TARGET_HOSTS: "d111111abcdef8.cloudfront.net",
        }),
      /https/,
    );
  });

  it("When the allow-list holds a wildcard, then it is refused even if another entry matches", () => {
    for (const hosts of [
      "*",
      "*.cloudfront.net",
      "d111111abcdef8.cloudfront.net,*.example.test",
    ]) {
      assert.throws(
        () =>
          resolveRunnerTarget({
            BPS_BASE_URL: UAT,
            BPS_ALLOWED_TARGET_HOSTS: hosts,
          }),
        /wildcard/i,
      );
    }
  });

  it("When the target has credentials or is not a URL, then it is refused", () => {
    for (const url of [
      "https://user:pw@127.0.0.1",
      "not a url",
      "http://127.0.0.1/?token=fixture",
      "https://localhost/#fragment",
      "ftp://127.0.0.1",
    ]) {
      assert.throws(
        () => resolveRunnerTarget({ BPS_BASE_URL: url }),
        RunnerConfigError,
      );
    }
  });

  it("When a host is listed with a different case, then it still matches exactly", () => {
    assert.equal(
      resolveRunnerTarget({
        BPS_BASE_URL: UAT,
        BPS_ALLOWED_TARGET_HOSTS: "D111111ABCDEF8.CloudFront.net",
      }).origin,
      UAT,
    );
  });
});
