// Test classification: contract
// Review status: Not Reviewed
// Evidence: synthetic
// Scope: Checks package shape with a dry run and compiles a strict consumer of the emitted client. Publishes nothing.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

const root = join(import.meta.dirname, "..", "..");

type ExportTarget = string | { [condition: string]: ExportTarget };

interface PackageJson {
  name?: string;
  private?: boolean;
  publishConfig?: { registry?: string };
  exports?: Record<string, ExportTarget>;
}

interface PackResult {
  files: { path: string }[];
}

const packageJson = JSON.parse(
  readFileSync(join(root, "package.json"), "utf8"),
) as PackageJson;

const exportTargets = (target: ExportTarget): string[] =>
  typeof target === "string"
    ? [target]
    : Object.values(target).flatMap(exportTargets);

const packedPaths = (): string[] => {
  const output = execFileSync(
    "npm",
    ["pack", "--dry-run", "--json", "--ignore-scripts"],
    { cwd: root, encoding: "utf8" },
  );
  const parsed = JSON.parse(output) as
    PackResult[] | Record<string, PackResult>;
  const results = Array.isArray(parsed) ? parsed : Object.values(parsed);
  return results.flatMap((result) => result.files.map((file) => file.path));
};

describe("published package shape", () => {
  it("is a public scoped package published to GitHub Packages", () => {
    assert.equal(packageJson.private, undefined);
    assert.equal(packageJson.name, "@buildproveship/api-framework");
    assert.equal(
      packageJson.publishConfig?.registry,
      "https://npm.pkg.github.com",
    );
  });

  it("typechecks the emitted client declaration for strict consumers", (t) => {
    const dir = mkdtempSync(join(root, ".consumer-"));
    t.after(() => {
      rmSync(dir, { recursive: true, force: true });
    });
    const fixture = join(dir, "consumer.mts");
    writeFileSync(
      fixture,
      `import type { localClient } from "@buildproveship/api-framework/client/v1";
import type { paths, operations } from "@buildproveship/api-framework/synthetic-api/v1";
import type { CoveragePlan } from "@buildproveship/api-framework/e2e/v1";
// @ts-expect-error -- reason: all generated operations require coverage
const incomplete: CoveragePlan<keyof operations> = {getHealth:["API-HEALTH-001"]};

declare const client: ReturnType<typeof localClient<paths>>;
await client.GET("/health");
// @ts-expect-error -- reason: contract guard against exposing write methods
await client.POST("/health");
// @ts-expect-error -- reason: contract guard against accepting unknown paths
await client.GET("/unknown-route");
// @ts-expect-error -- reason: contract guard against an unsupported export
import "@buildproveship/api-framework/client/v2";
`,
    );
    execFileSync(
      process.execPath,
      [
        join(root, "node_modules/typescript/bin/tsc"),
        "--noEmit",
        "--strict",
        "--module",
        "nodenext",
        "--target",
        "es2023",
        "--types",
        "node",
        "--noUncheckedSideEffectImports",
        fixture,
      ],
      { cwd: root, stdio: "inherit" },
    );
  });

  it("packs every export target and no compiled tests", () => {
    const paths = packedPaths();
    const targets = Object.values(packageJson.exports ?? {})
      .flatMap(exportTargets)
      .map((target) => target.replace(/^\.\//u, ""));
    assert.ok(targets.length > 0, "package.json declares no exports");
    for (const target of targets) {
      assert.ok(paths.includes(target), `packed files miss ${target}`);
    }
    assert.deepEqual(
      paths.filter((path) => path.startsWith("dist/tests/")),
      [],
    );
  });
});
