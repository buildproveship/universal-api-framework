// Testcontainers invokes project-wide down on failure. Only the ownership-checked
// cleanup path may delete resources, including on partial startup.
import { isAbsolute } from "node:path";
const [docker, host, ...args] = process.argv.slice(2);
if (
  !docker ||
  !isAbsolute(docker) ||
  !host?.startsWith("unix:///") ||
  args[0] !== "compose" ||
  !args.includes("up") ||
  args.includes("down") ||
  !process.execve
)
  throw new Error("Refusing unsupported Compose action");
process.execve(docker, [docker, "--host", host, ...args]);
