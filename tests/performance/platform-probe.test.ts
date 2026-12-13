// Test classification: unit
// Review status: Not Reviewed
// Evidence: synthetic
// Scope: Synthetic unit tests for verifyRuntimeEvidence in performance/platform-probe.ts using fake Docker inspect/exec outputs.
import test from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { verifyRuntimeEvidence } from "../../performance/platform-probe.ts";
import type { OwnedResources } from "../../performance/platform-model.ts";

const ROOT = "/tmp/synthetic-workspace";
const IMAGE = `sha256:${"a".repeat(64)}`;
const MOCK_IMAGE = `sha256:${"b".repeat(64)}`;
const PORT = 43210;

function validResources(): OwnedResources {
  return {
    network: [
      {
        Name: "proj_dev",
        Labels: { "com.docker.compose.network": "dev" },
        Internal: true,
        Driver: "bridge",
      },
      {
        Name: "proj_ingress",
        Labels: { "com.docker.compose.network": "ingress" },
        Internal: false,
        Driver: "bridge",
      },
    ],
    volume: [{ Name: "proj_data", Labels: {} }],
    container: [
      {
        Id: "gw-1",
        Image: IMAGE,
        Config: { Labels: { "com.docker.compose.service": "gateway" } },
        State: { Running: true, ExitCode: 0 },
        NetworkSettings: { Ports: {}, Networks: { proj_dev: {} } },
        HostConfig: { NetworkMode: "proj_dev" },
        Mounts: [],
      },
      {
        Id: "ing-1",
        Image: IMAGE,
        Config: { Labels: { "com.docker.compose.service": "ingress" } },
        State: { Running: true, ExitCode: 0 },
        NetworkSettings: {
          Ports: {
            "33336/tcp": [{ HostIp: "127.0.0.1", HostPort: String(PORT) }],
          },
          Networks: { proj_dev: {}, proj_ingress: {} },
        },
        HostConfig: { NetworkMode: "proj_ingress" },
        Mounts: [],
      },
      {
        Id: "cen-1",
        Image: IMAGE,
        Config: { Labels: { "com.docker.compose.service": "central" } },
        State: { Running: true, ExitCode: 0 },
        NetworkSettings: { Ports: {}, Networks: {} },
        HostConfig: { NetworkMode: "container:gw-1" },
        Mounts: [],
      },
      {
        Id: "wm-1",
        Image: MOCK_IMAGE,
        Config: { Labels: { "com.docker.compose.service": "wiremock" } },
        State: { Running: true, ExitCode: 0 },
        NetworkSettings: { Ports: {}, Networks: {} },
        HostConfig: { NetworkMode: "container:gw-1" },
        Mounts: [
          {
            Destination: "/home/wiremock/mappings",
            Source: join(ROOT, "ops/dev/wiremock/mappings"),
            RW: false,
          },
        ],
      },
    ],
  };
}

test("verifyRuntimeEvidence accepts valid isolated resources and probe output", async () => {
  const result = await verifyRuntimeEvidence({
    actual: validResources(),
    root: ROOT,
    image: IMAGE,
    mockImageId: MOCK_IMAGE,
    port: PORT,
    run: () =>
      Promise.resolve(
        JSON.stringify({
          noDefaultRoute: true,
          matchedLoginRequests: 1,
          unmatchedRequests: 0,
        }),
      ),
  });
  assert.deepEqual(result, {
    noDefaultRoute: true,
    matchedLoginRequests: 1,
    unmatchedRequests: 0,
  });
});

function byService(resources: OwnedResources, service: string) {
  const match = resources.container.find(
    (c) => c.Config.Labels["com.docker.compose.service"] === service,
  );
  assert.ok(match);
  return match;
}

test("verifyRuntimeEvidence rejects image mismatch, exposed ports, writable mounts, and failed isolation probes", async () => {
  const badImage = validResources();
  byService(badImage, "gateway").Image = MOCK_IMAGE;
  await assert.rejects(
    verifyRuntimeEvidence({
      actual: badImage,
      root: ROOT,
      image: IMAGE,
      mockImageId: MOCK_IMAGE,
      port: PORT,
      run: () => Promise.resolve("{}"),
    }),
    /Actual image or running state mismatch/,
  );

  const exposedGateway = validResources();
  byService(exposedGateway, "gateway").NetworkSettings.Ports = {
    "8080/tcp": [{ HostIp: "127.0.0.1", HostPort: "8080" }],
  };
  await assert.rejects(
    verifyRuntimeEvidence({
      actual: exposedGateway,
      root: ROOT,
      image: IMAGE,
      mockImageId: MOCK_IMAGE,
      port: PORT,
      run: () => Promise.resolve("{}"),
    }),
    /Unexpected actual publication/,
  );

  const writableMappings = validResources();
  const [mount] = byService(writableMappings, "wiremock").Mounts;
  assert.ok(mount);
  mount.RW = true;
  await assert.rejects(
    verifyRuntimeEvidence({
      actual: writableMappings,
      root: ROOT,
      image: IMAGE,
      mockImageId: MOCK_IMAGE,
      port: PORT,
      run: () => Promise.resolve("{}"),
    }),
    /Actual mapping mount mismatch/,
  );

  await assert.rejects(
    verifyRuntimeEvidence({
      actual: validResources(),
      root: ROOT,
      image: IMAGE,
      mockImageId: MOCK_IMAGE,
      port: PORT,
      run: () =>
        Promise.resolve(
          JSON.stringify({
            noDefaultRoute: false,
            matchedLoginRequests: 1,
            unmatchedRequests: 0,
          }),
        ),
    }),
    /Runtime isolation or mock matching failed/,
  );

  await assert.rejects(
    verifyRuntimeEvidence({
      actual: validResources(),
      root: ROOT,
      image: IMAGE,
      mockImageId: MOCK_IMAGE,
      port: PORT,
      run: () =>
        Promise.resolve(
          JSON.stringify({
            noDefaultRoute: true,
            matchedLoginRequests: 1,
            unmatchedRequests: 2,
          }),
        ),
    }),
    /Runtime isolation or mock matching failed/,
  );
});
