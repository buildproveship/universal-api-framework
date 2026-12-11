// Test classification: unit
// Review status: Not Reviewed
// Evidence: synthetic
// Scope: static checks of the runner image files (Dockerfile, .dockerignore): digest-pinned base, non-root user; it does not build the image.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

const root = join(import.meta.dirname, "..", "..");
const read = (file: string) => readFileSync(join(root, file), "utf8");

describe("Given the runner image files", () => {
  const dockerfile = read("Dockerfile");

  it("When the Dockerfile names a base image, then every FROM is node:24-bookworm-slim pinned by digest", () => {
    const froms = dockerfile.match(/^FROM .+$/gm) ?? [];
    assert.ok(froms.length >= 2, "multi-stage build expected");
    for (const from of froms) {
      assert.match(
        from,
        /^FROM node:24-bookworm-slim@sha256:[0-9a-f]{64}( AS \w+)?$/,
      );
    }
  });

  it("When the image runs, then it runs as the non-root node user with the runner entrypoint", () => {
    assert.match(dockerfile, /^USER node$/m);
    assert.match(
      dockerfile,
      /ENTRYPOINT \["node", "dist\/src\/runner\/main\.js"\]/,
    );
  });

  it("When production dependencies are installed, then lifecycle scripts are off and dev dependencies are left out", () => {
    assert.match(
      dockerfile,
      /pnpm install --frozen-lockfile --prod --ignore-scripts/,
    );
  });

  it(".dockerignore keeps secrets, git history and local output out of the build context", () => {
    const ignore = read(".dockerignore");
    for (const entry of [
      ".git",
      "node_modules",
      "dist",
      ".env",
      ".e2e-results",
    ]) {
      assert.match(ignore, new RegExp(`^${entry.replace(".", "\\.")}$`, "m"));
    }
  });
});
