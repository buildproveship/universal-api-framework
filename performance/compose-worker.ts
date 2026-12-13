import {
  DockerComposeEnvironment,
  PullPolicy,
  getContainerRuntimeClient,
} from "testcontainers";
import { fileURLToPath } from "node:url";
import { runtimeConfig, assertLocalContext } from "./platform-model.ts";

// Only a private child with an allowlisted environment may discover a daemon.
const [directory, overlay, project, docker, host] = process.argv.slice(2);
if (
  !directory ||
  !overlay ||
  !project ||
  !docker ||
  !host ||
  !/^rrk6-[a-f0-9-]{36}$/.test(project)
)
  throw new Error("Missing runtime parameters");
assertLocalContext({ Endpoints: { docker: { Host: host } } });
const client = await getContainerRuntimeClient();
const modem = client.container.dockerode.modem;
if (!("socketPath" in modem) || modem.socketPath !== host.slice(7))
  throw new Error("Runtime socket mismatch");
const seconds = runtimeConfig.startupSeconds;
await new DockerComposeEnvironment(directory, ["compose.yaml", overlay])
  .withProjectName(project)
  .withAutoCleanup(false)
  .withEnvironmentFile("/dev/null")
  .withPullPolicy(PullPolicy.neverPull())
  .withClientOptions({
    executable: {
      executablePath: process.execPath,
      options: [
        fileURLToPath(new URL("./compose-up.ts", import.meta.url)),
        docker,
        host,
      ],
    },
    commandOptions: ["--no-build", "--wait", "--wait-timeout", String(seconds)],
  })
  .withStartupTimeout(seconds * 1000)
  .up();
