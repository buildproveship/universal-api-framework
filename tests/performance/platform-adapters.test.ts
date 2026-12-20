// Test classification: integration
// Review status: Not Reviewed
// Evidence: synthetic
// Scope: pinned local Git tree and Dockerode HTTP operations over a fixture Unix socket, no daemon or remote repository.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { once } from "node:events";
import { verifySource, executable } from "../../performance/platform-source.ts";
import { dispose } from "../../performance/platform-engine.ts";

test("the approved commit, tree, dependency lock and mapping bytes must all match", async (t) => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "source-")));
  t.after(() => {
    rmSync(root, { recursive: true, force: true });
  });
  const git = await executable("git");
  const env = { HOME: root, PATH: "/usr/bin:/bin", GIT_CONFIG_NOSYSTEM: "1" };
  const run = (...args: string[]) =>
    execFileSync(git, args, { cwd: root, env, encoding: "utf8" }).trim();
  run("init", "-q");
  const mapping = "ops/dev/wiremock/mappings/test.json";
  mkdirSync(join(root, "ops/dev/wiremock/mappings"), { recursive: true });
  for (const file of [mapping, "ops/dev/compose.yaml", "package-lock.json"])
    writeFileSync(join(root, file), "{}");
  run("add", ".");
  run(
    "-c",
    "user.name=Fixture",
    "-c",
    "user.email=fixture@example.invalid",
    "commit",
    "-qm",
    "fixture",
  );
  const pin = {
    revision: run("rev-parse", "HEAD"),
    tree: run("rev-parse", "HEAD^{tree}"),
    lockSha256: createHash("sha256").update("{}").digest("hex"),
  };
  assert.equal((await verifySource(root, git, env, pin)).length, 2);
  for (const key of ["revision", "tree", "lockSha256"])
    await assert.rejects(
      verifySource(root, git, env, { ...pin, [key]: "different" }),
      /mismatch/,
    );
  run("update-index", "--assume-unchanged", mapping);
  writeFileSync(join(root, mapping), "changed");
  await assert.rejects(verifySource(root, git, env, pin), /committed blob/);
});
test("ownership-cleared cleanup addresses only the specified resource kind and id", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "d-"));
  const socket = join(dir, "s");
  const requests: string[] = [];
  const server = createServer((req, res) => {
    requests.push(String(req.method) + " " + String(req.url));
    res.writeHead(204).end();
  });
  t.after(() => {
    server.close();
    rmSync(dir, { recursive: true, force: true });
  });
  server.listen(socket);
  await once(server, "listening");
  const host = "unix://" + socket;
  for (const args of [
    ["container", "stop", "--time", "45", "central"],
    ["container", "rm", "-f", "worker"],
    ["network", "rm", "net"],
    ["volume", "rm", "data"],
  ])
    await dispose(host, args);
  assert.equal(requests.length, 4);
  assert.match(requests[0] ?? "", /^POST .*\/containers\/central\/stop\?t=45/);
  assert.match(
    requests[1] ?? "",
    /^DELETE .*\/containers\/worker\?force=(true|1)/,
  );
  assert.match(requests[2] ?? "", /^DELETE .*\/networks\/net/);
  assert.match(requests[3] ?? "", /^DELETE .*\/volumes\/data/);
});

test("failed startup removes temporary data even when settlement cannot be verified", async () => {
  const { failStartupWithSettlement } =
    await import("../../performance/platform-cleanup.ts");
  const { settlementOf } = await import("../../performance/settlement.ts");
  const { existsSync } = await import("node:fs");
  const root = mkdtempSync(join(tmpdir(), "cleanup-"));
  await assert.rejects(
    failStartupWithSettlement(
      new Error("startup"),
      () => Promise.reject(new Error("not settled")),
      { creationOutcomeUncertain: true },
      () => {
        rmSync(root, { recursive: true, force: true });
        return Promise.resolve();
      },
    ),
    (error: unknown) => settlementOf(error)?.creationOutcomeUncertain === true,
  );
  assert.equal(existsSync(root), false);
});

test("M8 inspectCommand and cleanupOwnedResources attach static secret-safe error codes", async () => {
  const { inspectCommand } =
    await import("../../performance/platform-engine.ts");
  const { cleanupOwnedResources } =
    await import("../../performance/platform-cleanup.ts");
  await assert.rejects(
    inspectCommand("/nonexistent-docker-binary", {}, ["version"], 1000),
    (error: unknown) => {
      assert.ok(error instanceof Error);
      assert.equal(error.message, "Docker inspection failed");
      assert.equal(
        (error as { code?: unknown }).code,
        "ERR_DOCKER_INSPECT_NOT_FOUND",
      );
      return true;
    },
  );
  await assert.rejects(
    inspectCommand(process.execPath, {}, ["-e", "process.exit(0)"], 1000, 1),
    (error: unknown) => {
      assert.ok(error instanceof Error);
      assert.equal(error.message, "Docker inspection failed");
      assert.equal(
        (error as { code?: unknown }).code,
        "ERR_DOCKER_INSPECT_TIMEOUT",
      );
      return true;
    },
  );

  const owned = {
    Id: "c1",
    Config: {
      Labels: {
        "com.docker.compose.project": "rrk6-test",
        "releaseready.performance.owner": "owner",
        "com.docker.compose.service": "gateway",
      },
    },
  };
  await assert.rejects(
    cleanupOwnedResources({
      resources: () =>
        Promise.resolve({ container: [owned], network: [], volume: [] }),
      json: () => Promise.resolve([owned]),
      run: () =>
        Promise.reject(
          Object.assign(new Error("Bearer sk_test_secret_leak"), {
            code: "ECONNREFUSED",
          }),
        ),
      project: "rrk6-test",
      owner: "owner",
      settleDelay: () => Promise.resolve(),
    }),
    (error: unknown) => {
      const settlement = (
        error as {
          settlement?: {
            cleanupFailures?: { errorCode?: string; reason: string }[];
          };
        }
      ).settlement;
      assert.ok(settlement?.cleanupFailures?.length);
      assert.equal(
        settlement.cleanupFailures[0]?.errorCode,
        "ERR_CLEANUP_NETWORK_ERROR",
      );
      assert.doesNotMatch(
        JSON.stringify(settlement),
        /sk_test_secret_leak|Bearer/,
      );
      return true;
    },
  );
});

test("M9 executable supports BPS_DOCKER_BIN override inside trusted directories and fails closed on invalid paths", async (t) => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "docker-bin-")));
  t.after(() => {
    rmSync(dir, { recursive: true, force: true });
  });
  const fakeDocker = join(dir, "docker");
  writeFileSync(fakeDocker, "#!/bin/sh\nexit 0\n", { mode: 0o755 });
  const trustedDir = dirname(process.execPath);
  assert.equal(
    await executable("docker", process.execPath),
    realpathSync(process.execPath),
  );
  await assert.rejects(executable("docker", fakeDocker), /trusted directory/);
  await assert.rejects(
    executable("docker", join(`${trustedDir}-evil`, "docker")),
    /trusted directory/,
  );
  await assert.rejects(
    executable("docker", join(trustedDir, "..", "tmp", "docker")),
    /trusted directory/,
  );
  await assert.rejects(
    executable("docker", "relative/docker"),
    /absolute path/,
  );
  await assert.rejects(executable("docker", dir), /trusted directory/);
  await assert.rejects(
    executable("docker", join(trustedDir, "missing-docker")),
  );
});
