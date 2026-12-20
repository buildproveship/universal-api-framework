import { mkdir, symlink, realpath } from "node:fs/promises";
import { join } from "node:path";
import { spawn, execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import Docker from "dockerode";
import {
  classifyErrorCategory,
  withErrorCode,
} from "../src/shared/error-code.ts";
import { check, runtimeConfig, assertLocalContext } from "./platform-model.ts";
const execute = promisify(execFile);
function bounded(timeout: number, deadline?: number) {
  const remaining =
    deadline === undefined ? timeout : Math.min(timeout, deadline - Date.now());
  check(remaining > 0, "Cleanup deadline exceeded");
  return remaining;
}
// The CLI is limited to context, Compose model and evidence reads.
export async function inspectCommand(
  docker: string,
  env: NodeJS.ProcessEnv,
  args: string[],
  timeout: number,
  deadline?: number,
) {
  let commandTimeout: number;
  try {
    commandTimeout = bounded(timeout, deadline);
  } catch {
    throw withErrorCode(
      new Error("Docker inspection failed"),
      "ERR_DOCKER_INSPECT_TIMEOUT",
    );
  }
  try {
    return (
      await execute(docker, args, {
        env,
        timeout: commandTimeout,
        maxBuffer: 4194304,
        encoding: "utf8",
      })
    ).stdout.trim();
  } catch (error) {
    throw withErrorCode(
      new Error("Docker inspection failed"),
      `ERR_DOCKER_INSPECT_${classifyErrorCategory(error).toUpperCase()}`,
    );
  }
}
export async function dispose(
  host: string,
  args: string[],
  timeout = 20000,
  deadline?: number,
) {
  assertLocalContext({ Endpoints: { docker: { Host: host } } });
  const engine = new Docker({
    socketPath: host.slice(7),
    timeout: bounded(timeout, deadline),
  });
  const id = args.at(-1);
  check(id, "Missing resource identity");
  const op = args.slice(0, 2).join(" ");
  switch (op) {
    case "container stop":
      await engine.getContainer(id).stop({ t: 45 });
      break;
    case "container rm":
      await engine.getContainer(id).remove({ force: true });
      break;
    case "network rm":
      await engine.getNetwork(id).remove();
      break;
    case "volume rm":
      await engine.getVolume(id).remove();
      break;
    default:
      throw new Error("Unsupported cleanup action");
  }
  return "";
}

interface Launch {
  directory: string;
  overlay: string;
  project: string;
  docker: string;
  host: string;
  temporary: string;
  env: NodeJS.ProcessEnv;
}
export function composeLaunch({
  directory,
  overlay,
  project,
  docker,
  host,
  temporary,
  env,
}: Launch) {
  assertLocalContext({ Endpoints: { docker: { Host: host } } });
  return {
    args: [
      fileURLToPath(new URL("./compose-worker.ts", import.meta.url)),
      directory,
      overlay,
      project,
      docker,
      host,
    ],
    env: {
      PATH: env.PATH,
      RR_DEV_IMAGE: env.RR_DEV_IMAGE,
      HOME: temporary,
      DOCKER_HOST: host,
      LANG: "C",
    },
  };
}
export async function startCompose(input: Launch) {
  const { args, env } = composeLaunch(input);
  // Docker Desktop installs Compose as a per-user plugin. Expose only the binary.
  if (input.env.HOME) {
    const plugin = await realpath(
      join(input.env.HOME, ".docker", "cli-plugins", "docker-compose"),
    ).catch(() => undefined);
    if (plugin) {
      const plugins = join(input.temporary, ".docker", "cli-plugins");
      await mkdir(plugins, { recursive: true, mode: 0o700 });
      await symlink(plugin, join(plugins, "docker-compose"));
    }
  }
  await new Promise<void>((resolve, reject) => {
    const child = spawn(process.execPath, args, {
      env,
      detached: true,
      stdio: "ignore",
      cwd: input.temporary,
    });
    let expired = false;
    const timer = setTimeout(
      () => {
        expired = true;
        if (child.pid)
          try {
            process.kill(-child.pid, "SIGKILL");
          } catch {
            child.kill("SIGKILL");
          }
      },
      (runtimeConfig.startupSeconds + 15) * 1000,
    );
    child.once("error", () => {
      clearTimeout(timer);
      reject(
        withErrorCode(
          new Error("Runtime worker unavailable"),
          "ERR_COMPOSE_WORKER_UNAVAILABLE",
        ),
      );
    });
    child.once("close", (code) => {
      clearTimeout(timer);
      if (code === 0 && !expired) resolve();
      else
        reject(
          withErrorCode(
            new Error("Isolated Compose startup failed"),
            expired ? "ERR_COMPOSE_TIMEOUT" : "ERR_COMPOSE_EXIT",
          ),
        );
    });
  });
}
