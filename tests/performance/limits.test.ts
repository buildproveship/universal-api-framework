// Test classification: unit
// Review status: Not Reviewed
// Evidence: synthetic
// Scope: the shared performance safety ceilings used by the Node runner and the k6 workload; it does not start k6 or a fixture.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  absoluteLimits,
  hardLimitsWithinCeilings,
  lifecycleRequestCount,
  parseApprovedLoopbackOrigin,
  workloadWithinLimits,
  type HardLimits,
} from "../../performance/limits.js";
import { readProfiles } from "./support.ts";

const profiles = readProfiles();
const limits = { ...absoluteLimits };
const workload = {
  vus: 1,
  ratePerSecond: 1,
  durationSeconds: 2,
  requestTimeoutMilliseconds: 1000,
  maxRequests: 2,
};

describe("Shared performance safety ceilings", () => {
  it("Given the versioned profiles, then every workload and its lifecycle requests fit the hard limits", () => {
    assert.equal(hardLimitsWithinCeilings(profiles.hardLimits), true);
    for (const [name, profile] of Object.entries(profiles.profiles)) {
      for (const selected of profile.workloads) {
        assert.equal(
          workloadWithinLimits(
            profiles.workloads[selected as keyof typeof profiles.workloads],
            profiles.hardLimits,
            lifecycleRequestCount(name),
          ),
          true,
          selected,
        );
      }
    }
  });

  it("Given a hard limit above its absolute ceiling or not a positive integer, then the limits are refused", () => {
    for (const name of Object.keys(absoluteLimits) as (keyof HardLimits)[]) {
      for (const value of [absoluteLimits[name] + 1, 0, 1.5, "1", undefined]) {
        assert.equal(
          hardLimitsWithinCeilings({ ...limits, [name]: value }),
          false,
          `${name}=${String(value)}`,
        );
      }
    }
    assert.equal(hardLimitsWithinCeilings(undefined), false);
  });

  it("Given a workload over any configured limit, then it is refused", () => {
    assert.equal(workloadWithinLimits(workload, limits), true);
    for (const override of [
      { vus: 3 },
      { ratePerSecond: 3 },
      { durationSeconds: 11 },
      { requestTimeoutMilliseconds: 1001 },
      { maxRequests: 21 },
      { vus: 0 },
      { maxRequests: 1.5 },
      { ratePerSecond: undefined },
    ]) {
      assert.equal(
        workloadWithinLimits({ ...workload, ...override }, limits),
        false,
        JSON.stringify(override),
      );
    }
    assert.equal(
      workloadWithinLimits(
        { ...workload, ratePerSecond: 2, durationSeconds: 10, maxRequests: 20 },
        limits,
      ),
      true,
    );
    assert.equal(
      workloadWithinLimits(
        { ...workload, ratePerSecond: 2, durationSeconds: 10, maxRequests: 20 },
        { ...limits, maxRequestCount: 19 },
      ),
      false,
    );
    assert.equal(workloadWithinLimits(undefined, limits), false);
  });

  it("Given Dev login and logout, then they count against both request ceilings", () => {
    assert.equal(lifecycleRequestCount("dev"), 2);
    assert.equal(lifecycleRequestCount("direct-mock"), 0);
    assert.equal(
      workloadWithinLimits(workload, limits, lifecycleRequestCount("dev")),
      false,
    );
    assert.equal(
      workloadWithinLimits(
        { ...workload, maxRequests: 4 },
        limits,
        lifecycleRequestCount("dev"),
      ),
      true,
    );
  });

  it("Given k6 target inputs, then only approved owned loopback origins pass", () => {
    const direct = profiles.profiles["direct-mock"];
    const dev = profiles.profiles.dev;
    assert.equal(
      parseApprovedLoopbackOrigin({
        profileName: "direct-mock",
        profile: direct,
        workloadName: "smoke",
        targetUrl: "http://127.0.0.1:49151/",
        ownedPort: "49151",
      }),
      "http://127.0.0.1:49151",
    );
    assert.equal(
      parseApprovedLoopbackOrigin({
        profileName: "direct-mock",
        profile: direct,
        workloadName: "smoke",
        targetUrl: "http://127.0.0.1:1024/",
        ownedPort: "1024",
      }),
      "http://127.0.0.1:1024",
    );
    assert.equal(
      parseApprovedLoopbackOrigin({
        profileName: "dev",
        profile: dev,
        workloadName: "dev-smoke",
        targetUrl: "http://127.0.0.1:49152/",
        ownedPort: "49152",
      }),
      "http://127.0.0.1:49152",
    );
    for (const [profileName, profile, workloadName, targetUrl, ownedPort] of [
      ["dev", dev, "dev-smoke", "http://127.0.0.1:1024/", "1024"],
      ["dev", dev, "dev-smoke", "http://127.0.0.1:33336/", "33336"],
      ["dev", dev, "dev-smoke", "http://127.0.0.1:38089/", "38089"],
      ["direct-mock", direct, "smoke", "http://127.0.0.1:49151", "49151"],
      ["direct-mock", direct, "smoke", "http://127.0.0.1:08080/", "08080"],
      ["direct-mock", direct, "smoke", "http://127.0.0.1:1023/", "1023"],
      ["direct-mock", direct, "smoke", "http://127.0.0.1:65536/", "65536"],
      ["direct-mock", direct, "smoke", "http://127.0.0.1:49151/", "49150"],
      ["direct-mock", direct, "smoke", "http://localhost:49151/", "49151"],
      [
        "direct-mock",
        direct,
        "smoke",
        "http://user:pass@127.0.0.1:49151/",
        "49151",
      ],
      ["direct-mock", direct, "smoke", "http://127.0.0.1:49151/?a=1", "49151"],
      ["unknown", direct, "smoke", "http://127.0.0.1:49151/", "49151"],
    ] as const) {
      assert.equal(
        parseApprovedLoopbackOrigin({
          profileName,
          profile,
          workloadName,
          targetUrl,
          ownedPort,
        }),
        undefined,
        `${profileName} ${targetUrl} (${ownedPort})`,
      );
    }
  });
});
