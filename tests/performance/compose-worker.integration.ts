// Test classification: integration
// Review status: Not Reviewed
// Evidence: synthetic
// Scope: explicit Docker-only worker test with the pinned local WireMock image and no network or Platform services.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import Docker from "dockerode";
import { startCompose, dispose } from "../../performance/platform-engine.ts";
import {
  childEnvironment,
  executable,
} from "../../performance/platform-source.ts";
import {
  runtimeConfig,
  assertOwned,
  assertLocalContext,
} from "../../performance/platform-model.ts";

for (const healthy of [true, false]) {
  test(
    healthy
      ? "worker starts an isolated local image"
      : "worker reports failed health without broad teardown",
    async (t) => {
      const owner = randomUUID(),
        project = "rrk6-" + owner;
      const docker = await executable("docker"),
        env = childEnvironment(runtimeConfig.wiremockImage);
      const context = JSON.parse(
        execFileSync(docker, ["context", "inspect"], { encoding: "utf8", env }),
      ) as Parameters<typeof assertLocalContext>[0][];
      const host = assertLocalContext(context[0]);
      const engine = new Docker({ socketPath: host.slice(7), timeout: 20000 });
      const image = await engine
        .getImage(runtimeConfig.wiremockImage)
        .inspect();
      const directory = await mkdtemp(join(tmpdir(), "rrk6-check-"));
      const overlay = join(directory, "overlay.yaml");
      const containers = () =>
        engine.listContainers({
          all: true,
          filters: { label: ["com.docker.compose.project=" + project] },
        });
      t.after(async () => {
        try {
          for (const entry of await containers()) {
            const actual = await engine.getContainer(entry.Id).inspect();
            assertOwned(actual, project, owner);
            await dispose(host, ["container", "rm", "-f", entry.Id]);
          }
          assert.equal((await containers()).length, 0);
        } finally {
          await rm(directory, { recursive: true, force: true });
        }
      });
      await writeFile(
        join(directory, "compose.yaml"),
        JSON.stringify({
          services: {
            fixture: {
              image: runtimeConfig.wiremockImage,
              pull_policy: "never",
              network_mode: "none",
              cap_drop: ["ALL"],
              security_opt: ["no-new-privileges:true"],
              mem_limit: "512m",
              pids_limit: 128,
            },
          },
        }),
      );
      await writeFile(
        overlay,
        JSON.stringify({
          services: {
            fixture: {
              labels: { "releaseready.performance.owner": owner },
              healthcheck: {
                test: ["CMD", healthy ? "/bin/true" : "/bin/false"],
                interval: "1s",
                timeout: "1s",
                start_period: "1s",
                retries: 2,
              },
            },
          },
        }),
      );
      const start = startCompose({
        directory,
        overlay,
        project,
        docker,
        host,
        temporary: directory,
        env,
      });
      if (healthy) await start;
      else await assert.rejects(start, /startup failed/);
      const listed = await containers();
      assert.equal(listed.length, 1);
      const [entry] = listed;
      assert.ok(entry);
      const actual = await engine.getContainer(entry.Id).inspect();
      assertOwned(actual, project, owner);
      assert.equal(actual.HostConfig.NetworkMode, "none");
      assert.equal(actual.Image, image.Id);
      assert.equal(
        actual.State.Health?.Status,
        healthy ? "healthy" : "unhealthy",
      );
    },
  );
}
