import { promisify } from "node:util";
import { execFile } from "node:child_process";
import {
  access,
  constants,
  readFile,
  realpath,
  lstat,
  readdir,
} from "node:fs/promises";
import { homedir } from "node:os";
import { join, dirname, isAbsolute, resolve } from "node:path";
import { createHash } from "node:crypto";
import { readDockerBinEnv } from "./env.ts";
import { check, runtimeConfig } from "./platform-model.ts";
const execute = promisify(execFile);
const sha256 = (bytes: Buffer) =>
  createHash("sha256").update(bytes).digest("hex");
function trustedDirectories(): string[] {
  return [
    join(homedir(), ".docker", "bin"),
    dirname(process.execPath),
    "/usr/local/bin",
    "/usr/bin",
    "/bin",
  ];
}
/** No inherited proxy, Compose overrides, token, or application environment. */
export function childEnvironment(image: string): NodeJS.ProcessEnv {
  return {
    PATH: trustedDirectories().join(":"),
    HOME: homedir(),
    LANG: "C",
    RR_DEV_IMAGE: image,
    DOCKER_CLI_HINTS: "false",
  };
}
export async function executable(
  name: string,
  dockerBin = name === "docker" ? readDockerBinEnv() : undefined,
): Promise<string> {
  if (name === "docker" && dockerBin !== undefined) {
    check(isAbsolute(dockerBin), "BPS_DOCKER_BIN must be an absolute path");
    const trustedDirs = new Set(
      trustedDirectories().map((directory) => resolve(directory)),
    );
    check(
      trustedDirs.has(dirname(resolve(dockerBin))),
      "BPS_DOCKER_BIN must reside in a trusted directory",
    );
    const path = await realpath(dockerBin);
    check(
      (await lstat(path)).isFile(),
      "BPS_DOCKER_BIN must point to an executable file",
    );
    await access(path, constants.X_OK);
    return path;
  }
  for (const directory of trustedDirectories()) {
    try {
      const path = await realpath(join(directory, name));
      if ((await lstat(path)).isFile()) return path;
    } catch {
      /* try next trusted location */
    }
  }
  throw new Error(`Required executable unavailable: ${name}`);
}
export async function verifySource(
  root: string,
  git: string,
  env: NodeJS.ProcessEnv,
  expected: Pick<
    typeof runtimeConfig,
    "revision" | "tree" | "lockSha256"
  > = runtimeConfig,
): Promise<{ path: string; sha256: string }[]> {
  const run = async (args: string[]) =>
    (
      await execute(git, ["-C", root, ...args], {
        env,
        timeout: 15000,
        maxBuffer: 8 * 1024 * 1024,
        encoding: "buffer",
      })
    ).stdout;
  check(
    (await run(["rev-parse", "HEAD"])).toString().trim() === expected.revision,
    "Platform revision mismatch",
  );
  check(
    (await run(["rev-parse", "HEAD^{tree}"])).toString().trim() ===
      expected.tree,
    "Platform tree mismatch",
  );
  check(
    !(await run(["status", "--porcelain", "--untracked-files=all"])).length,
    "Platform source must be clean",
  );
  check(
    sha256(await readFile(join(root, "package-lock.json"))) ===
      expected.lockSha256,
    "Platform lock mismatch",
  );
  const files = (
    await run([
      "ls-files",
      "-z",
      "ops/dev/compose.yaml",
      "ops/dev/wiremock/mappings",
    ])
  )
    .toString()
    .split("\0")
    .filter(Boolean);
  check(files.length > 1, "Missing committed mappings");
  const identities = [];
  for (const path of files) {
    const full = join(root, path);
    check(
      (await lstat(full)).isFile() && (await realpath(full)) === full,
      "Mapping or compose path is not a regular canonical file",
    );
    const bytes = await readFile(full);
    check(
      bytes.equals(await run(["show", `${expected.revision}:${path}`])),
      "Platform mapping or compose differs from committed blob",
    );
    identities.push({ path, sha256: sha256(bytes) });
  }
  const directory = join(root, "ops/dev/wiremock/mappings");
  check(
    (await readdir(directory)).length === files.length - 1,
    "Unexpected mapping files",
  );
  return identities;
}
