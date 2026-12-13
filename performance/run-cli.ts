import { parseArgs } from "node:util";

export interface Selection {
  profile: string;
  workload: string;
  fixture: string;
  "platform-root"?: string;
  "platform-image"?: string;
}

const allowedOptions = [
  "profile",
  "workload",
  "fixture",
  "platform-root",
  "platform-image",
] as const;

const optionError =
  "Allowed options are --profile, --workload, --fixture, --platform-root, and --platform-image with configured values only.";

export function parseArguments(args: string[]): Selection {
  let parsed: Partial<Record<string, string[]>>;
  try {
    parsed = parseArgs({
      args,
      strict: true,
      allowPositionals: false,
      options: Object.fromEntries(
        allowedOptions.map((name) => [
          name,
          { type: "string" as const, multiple: true },
        ]),
      ),
    }).values;
  } catch {
    throw new Error(optionError);
  }
  const selection: Selection = {
    profile: "direct-mock",
    workload: "smoke",
    fixture: "passing",
  };
  for (const key of allowedOptions) {
    const values = parsed[key];
    if (values === undefined) continue;
    if (values.length !== 1)
      throw new Error(`Option --${key} may be selected only once.`);
    const [value = ""] = values;
    // parseArgs accepts "--profile=--workload"; a value must never look like an option.
    if (value.startsWith("--")) throw new Error(optionError);
    selection[key] = value;
  }
  return selection;
}

export function writeRunMessage(line: string): void {
  process.stdout.write(`${line}\n`);
}

export function writeRunError(line: string): void {
  process.stderr.write(`${line}\n`);
}
