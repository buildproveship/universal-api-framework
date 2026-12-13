// Test classification: integration
// Review status: Not Reviewed
// Evidence: synthetic
// Scope: offline OpenAPI 3.0 document-schema validation through validateDocumentSchema() and inspectInput() with the pinned libraries and synthetic documents; it does not prove full specification conformance.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import fs from "node:fs";
import http from "node:http";
import https from "node:https";
import childProcess from "node:child_process";
import { createRequire, syncBuiltinESMExports } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import RefParser from "@apidevtools/json-schema-ref-parser";
import { inspectInput } from "../src/intake/intake-inspection.js";
import { validateDocumentSchema } from "../src/intake/preflight.js";
import { policy, document, success } from "./fixtures/schema-input.js";
describe("Offline OpenAPI 3.0 document-schema validation", () => {
  it("Given external references, unsafe YAML or excluded versions, then the validator is never invoked", async (t) => {
    const spy = t.mock.method(RefParser.prototype, "dereference", () =>
      Promise.reject(new Error("must not invoke")),
    );
    for (const ref of [
      "https://example.invalid/private",
      "file:///synthetic-private.yaml",
      "../synthetic.yaml",
    ]) {
      const candidate = document();
      candidate.components.schemas.Alias.$ref = ref;
      const result = await inspectInput({
        source: JSON.stringify(candidate),
        format: "json",
        policy,
        mode: "schema",
      });
      assert.equal(result.status, "rejected");
      assert.equal(result.code, "reference-unsupported");
    }
    await inspectInput({
      source: "openapi: 3.0.3\na: !!str private",
      format: "yaml",
      policy,
      mode: "schema",
    });
    await inspectInput({
      source: JSON.stringify(document("3.1.0")),
      format: "json",
      policy,
      mode: "schema",
    });
    assert.equal(spy.mock.callCount(), 0);
  });

  it("Given valid in-memory input, then all file/HTTP and secondary-parser hooks remain unused", async (t) => {
    // Load trusted code before interception; module loading is not document I/O.
    assert.deepEqual(
      await inspectInput({
        source: JSON.stringify(document()),
        format: "json",
        policy,
        mode: "schema",
      }),
      success,
    );
    const require = createRequire(import.meta.url);
    const root = dirname(
      require.resolve("@apidevtools/json-schema-ref-parser"),
    );
    // The ref-parser's internal parser and resolver plugins, loaded the same way the library loads them.
    const plugin = (path: string) =>
      (require(join(root, path)) as { default: Record<string, () => unknown> })
        .default;
    const parsers = ["json", "yaml", "text", "binary"].map((kind) =>
      plugin(`parsers/${kind}.js`),
    );
    const resolvers = ["file", "http"].map((kind) =>
      plugin(`resolvers/${kind}.js`),
    );
    const denied = () => {
      throw new Error("document I/O forbidden");
    };
    const spies: { mock: { callCount: () => number } }[] = [
      t.mock.method(fs.promises, "readFile", denied),
      t.mock.method(fs, "readFileSync", denied),
      t.mock.method(http, "request", denied),
      t.mock.method(https, "request", denied),
      t.mock.method(globalThis, "fetch", denied),
    ];
    for (const parser of parsers)
      spies.push(t.mock.method(parser, "parse", denied));
    for (const resolver of resolvers)
      spies.push(t.mock.method(resolver, "read", denied));
    const candidate = {
      ...document(),
      servers: [{ url: "https://example.invalid/private" }],
    };
    assert.deepEqual(
      await inspectInput({
        source: JSON.stringify(candidate),
        format: "json",
        policy,
        mode: "schema",
      }),
      success,
    );
    for (const spy of spies) assert.equal(spy.mock.callCount(), 0);
  });

  it("Given missing resources, timeout or process creation failure, then validation fails closed", async (t) => {
    const source = JSON.stringify(document());
    assert.deepEqual(
      await validateDocumentSchema(source, "json", { ...policy, maxBytes: 1 }),
      {
        status: "rejected",
        code: "bytes-exceeded",
      },
    );
    assert.deepEqual(
      await validateDocumentSchema(source, "json", { ...policy, timeoutMs: 1 }),
      {
        status: "rejected",
        code: "timeout",
      },
    );
    const spy = t.mock.method(childProcess, "fork", () => {
      throw new Error("synthetic-private-startup-error");
    });
    syncBuiltinESMExports();
    try {
      assert.deepEqual(await validateDocumentSchema(source, "json", policy), {
        status: "rejected",
        code: "worker-failed",
      });
    } finally {
      spy.mock.restore();
      syncBuiltinESMExports();
    }
    assert.deepEqual(
      await validateDocumentSchema(source, "json", policy),
      success,
    );
  });

  it("Given isolated resource exhaustion, then the caller survives and a later schema validation succeeds", () => {
    const probe = childProcess.spawnSync(
      process.execPath,
      [
        fileURLToPath(
          new URL("./fixtures/schema-resource-probe.js", import.meta.url),
        ),
      ],
      {
        encoding: "utf8",
        timeout: 20_000,
        killSignal: "SIGKILL",
        maxBuffer: 16_384,
      },
    );
    assert.equal(probe.error, undefined);
    assert.equal(
      probe.status,
      0,
      `status=${String(probe.status)} signal=${String(probe.signal)}`,
    );
    assert.deepEqual(JSON.parse(probe.stdout), {
      invalidResource: { status: "rejected", code: "policy-required" },
      exhausted: { status: "rejected", code: "worker-failed" },
      recovery: success,
    });
  });
});
