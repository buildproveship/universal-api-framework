// Test classification: unit
// Review status: Not Reviewed
// Evidence: synthetic
// Scope: private worker environment and socket checks without starting Docker.
import { test } from "node:test";
import assert from "node:assert/strict";
import { composeLaunch } from "../../performance/platform-engine.ts";
const options = {
  directory: "/fixture",
  overlay: "/fixture/overlay",
  project: "isolated",
  docker: "/bin/docker",
  host: "unix:///run/docker.sock",
  temporary: "/private",
  env: {
    PATH: "/bin",
    RR_DEV_IMAGE: "pinned",
    COMPOSE_FILE: "unexpected",
    SECRET: "fixture",
  },
};
test("launch pins socket and excludes parent secrets and compose overrides", () => {
  const launch = composeLaunch(options);
  assert.deepEqual(launch.env, {
    PATH: "/bin",
    HOME: "/private",
    LANG: "C",
    RR_DEV_IMAGE: "pinned",
    DOCKER_HOST: options.host,
  });
  assert.equal(launch.args.at(-1), options.host);
});
test("remote engine rejected before worker creation", () => {
  assert.throws(
    () => composeLaunch({ ...options, host: "tcp://example.invalid" }),
    /local Unix/,
  );
});
