// Test classification: unit
// Review status: Not Reviewed
// Evidence: synthetic
// Scope: Reads package.json, .npmrc, the guardrails config and the husky hooks to check the repo uses @pamirascent/code-governance and the buildproveship tool names, and that no old package or releaseready tool name returns; it does not run the tools.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";

const root = resolve(import.meta.dirname, "..", "..");
const read = (file: string) => readFileSync(resolve(root, file), "utf8");
const oldNames =
  /@buildproveship\/config|@releaseready\/config|releaseready-guardrails|releaseready-hooks/;

describe("Given the shared code-governance package", () => {
  it("When package.json is read Then it depends on @pamirascent/code-governance and uses the new tool names", () => {
    const pkg = JSON.parse(read("package.json")) as {
      devDependencies: Record<string, string>;
      scripts: Record<string, string>;
    };
    assert.ok(pkg.devDependencies["@pamirascent/code-governance"]);
    assert.doesNotMatch(read("package.json"), oldNames);
    assert.match(
      pkg.scripts["check:guardrails"] ?? "",
      /buildproveship-guardrails/,
    );
  });

  it("When the configs are read Then none name the old package or tool names and the registry line exists", () => {
    for (const file of [
      "eslint.config.js",
      "tsconfig.json",
      ".husky/pre-commit",
      ".husky/commit-msg",
      ".husky/pre-push",
      "buildproveship-guardrails.json",
    ]) {
      assert.doesNotMatch(read(file), oldNames, file);
    }
    assert.equal(
      existsSync(resolve(root, "releaseready-guardrails.json")),
      false,
    );
    assert.match(
      read(".npmrc"),
      /^@pamirascent:registry=https:\/\/registry\.npmjs\.org$/m,
    );
  });
});

it("retains the private scope and needs no registry token for tooling", () => {
  assert.ok(
    read(".npmrc").includes(
      "@buildproveship:registry=https://npm.pkg.github.com",
    ),
  );
  assert.doesNotMatch(
    read("pnpm-lock.yaml"),
    /npm\.pkg\.github\.com.*pamirascent/,
  );
  assert.doesNotMatch(read("Dockerfile"), /secret|userconfig|\|\| true/);
  assert.doesNotMatch(
    read(".github/workflows/copilot-setup-steps.yml"),
    /NODE_AUTH_TOKEN/,
  );
  assert.equal(existsSync(resolve(root, ".claude/hooks/no-bypass.js")), false);
  const claudeSettings = read(".claude/settings.json");
  assert.match(claudeSettings, /bps-no-bypass-hook/);
  assert.match(claudeSettings, /pnpm install --frozen-lockfile/);
  assert.doesNotMatch(
    read("pnpm-workspace.yaml"),
    /minimumReleaseAgeExclude:[\s\S]*\s\|\|\s/,
  );
  assert.equal(existsSync(resolve(root, ".github/workflows/ci.yml")), false);
  const prWorkflow = read(".github/workflows/pr.yml");
  assert.match(prWorkflow, /name: ci \/ ci/);
  assert.match(prWorkflow, /bps-arch-guard --base/);
  const pkg = JSON.parse(read("package.json")) as {
    scripts: Record<string, string>;
    devDependencies: Record<string, string>;
  };
  assert.equal(pkg.scripts["check:arch"], "bps-arch-guard");
  assert.match(
    pkg.devDependencies["@pamirascent/code-governance"] ?? "",
    /^\^\d+\.\d+\.\d+$/,
  );
  assert.equal(
    existsSync(resolve(root, ".github/copilot-instructions.md")),
    true,
  );
});
