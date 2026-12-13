// Process entrypoint of the runner image: runs the runner against the environment and sets the exit code.
import { runRunner } from "./cli.js";
import { readRunnerEnv } from "./env.js";

process.exitCode = await runRunner(readRunnerEnv());
