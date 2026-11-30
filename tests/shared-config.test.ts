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
      /^@pamirascent:registry=https:\/\/npm\.pkg\.github\.com$/m,
    );
  });
});
