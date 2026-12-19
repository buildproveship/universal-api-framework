import { generateTypes, clientSource } from "./client.ts";
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { parseArgs } from "node:util";

const root = join(import.meta.dirname, "..", "..");
// One entry per contract. Add the Test Management and TDM contracts here to follow the same pattern.
const CLIENTS = [
  {
    spec: join(root, "contracts", "synthetic-api.openapi.json"),
    out: join(root, "src", "generated", "synthetic-api"),
  },
];
async function generateInto(spec: string, outputDir: string): Promise<void> {
  writeFileSync(
    join(outputDir, "paths.ts"),
    await generateTypes(readFileSync(spec, "utf8")),
  );
  writeFileSync(join(outputDir, "index.ts"), clientSource);
}

function listFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(dir, join(entry.parentPath, entry.name)))
    .sort();
}

function differences(expectedDir: string, actualDir: string): string[] {
  const expected = listFiles(expectedDir);
  const actual = listFiles(actualDir);
  const problems = [
    ...expected.filter((f) => !actual.includes(f)).map((f) => `missing: ${f}`),
    ...actual
      .filter((f) => !expected.includes(f))
      .map((f) => `unexpected: ${f}`),
  ];
  for (const file of expected.filter((f) => actual.includes(f))) {
    if (
      readFileSync(join(expectedDir, file), "utf8") !==
      readFileSync(join(actualDir, file), "utf8")
    ) {
      problems.push(`changed: ${file}`);
    }
  }
  return problems;
}

async function main(argv: string[]): Promise<number> {
  const [command, ...args] = argv;
  if (command !== "generate" && command !== "check") {
    process.stderr.write(
      "Usage: cli.ts generate [--out dir] | check [--against dir]\n",
    );
    return 2;
  }
  let override: string | undefined;
  try {
    override =
      command === "check"
        ? parseArgs({
            args,
            options: { against: { type: "string" } },
            strict: true,
            allowPositionals: false,
          }).values.against
        : parseArgs({
            args,
            options: { out: { type: "string" } },
            strict: true,
            allowPositionals: false,
          }).values.out;
  } catch {
    process.stderr.write(
      "Usage: cli.ts generate [--out dir] | check [--against dir]\n",
    );
    return 2;
  }
  for (const client of CLIENTS) {
    const scratch = mkdtempSync(join(tmpdir(), "uaf-generate-"));
    try {
      const target = override ?? client.out;
      if (command === "generate") {
        await generateInto(client.spec, scratch);
        rmSync(target, { recursive: true, force: true });
        cpSync(scratch, target, { recursive: true });
        process.stdout.write(`${relative(root, target)} generated\n`);
      } else {
        await generateInto(client.spec, scratch);
        const problems = differences(scratch, target);
        if (problems.length > 0) {
          process.stderr.write(
            `Drift in ${relative(root, target)}; run pnpm run generate:\n${problems.join("\n")}\n`,
          );
          return 1;
        }
        process.stdout.write(`${relative(root, target)} is up to date\n`);
      }
    } finally {
      rmSync(scratch, { recursive: true, force: true });
    }
  }
  return 0;
}

process.exitCode = await main(process.argv.slice(2));
