// Test classification: integration
// Review status: Not Reviewed
// Evidence: synthetic
// Scope: SDK redaction, schema inventory, guarded HTTP transport and isolated runner against owned loopback fixtures.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createServer } from "node:http";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { closeServer, listenOnLoopback } from "../performance/loopback.js";
import { createRedactor } from "../src/redaction.js";
import { redactHeaders } from "../src/report/redact.js";
import { createProfileFetch } from "../src/e2e/profile-fetch.js";
import { buildInventory } from "../src/versioning/inventory.js";
import { runSuite } from "../src/runner/suite.js";
import { startSyntheticApi } from "./fixtures/synthetic-api.js";

test("BPSRUN-144 preserves correlation IDs while hiding credentials and overlapping literals", () => {
  const redact = createRedactor(["private", "private-value"]);
  for (const id of [
    "123e4567-e89b-42d3-a456-426614174000",
    "ab09".repeat(16),
    "Z_".repeat(16),
    "req-" + "x".repeat(48),
  ]) {
    assert.equal(redact(id), id);
    assert.equal(
      redact("Bearer fixture " + id + " sk_test_synthetic"),
      "[REDACTED] " + id + " [REDACTED]",
    );
    assert.equal(redactHeaders({ "X-Request-ID": id })["x-request-id"], id);
  }
  assert.equal(
    redact("a private-value and private"),
    "a [REDACTED] and [REDACTED]",
  );
  assert.deepEqual(redact({ Authorization: "opaque", apiKey: "abc" }), {
    Authorization: "[REDACTED]",
    apiKey: "[REDACTED]",
  });
  for (const secret of [
    "Bearer fake",
    "token=" + "q".repeat(32),
    "refresh_token=secret",
    "Basic dGVzdA==",
    "sk_test_fixture",
    "ghp_" + "x".repeat(36),
    "eyJabc.def.ghi",
    "x-api-key: fixture",
  ]) {
    assert.equal(redact(secret), "[REDACTED]");
    assert.equal(
      redactHeaders({ "x-request-id": secret })["x-request-id"],
      "[redacted]",
    );
  }
});

test("BPSRUN-145 preserves Request data, overrides and cancellation", async (t) => {
  const server = createServer((req, res) => {
    let body = "";
    req.setEncoding("utf8");
    req.on("data", (chunk: string) => {
      body += chunk;
    });
    req.on("end", () =>
      res.end([req.method, req.headers["x-test"], body].join("/")),
    );
  });
  const origin = await listenOnLoopback(server);
  t.after(() => closeServer(server));
  const guarded = createProfileFetch({
    origin,
    name: "local",
    allowedMethods: ["POST", "PATCH", "PUT"],
  });
  for (const method of ["POST", "PUT", "PATCH"]) {
    const request = new Request(origin, {
      method,
      headers: { "x-test": "header" },
      body: "payload",
    });
    assert.equal(
      await (await guarded(request)).text(),
      method + "/header/payload",
    );
  }
  const init = {
    method: "PATCH",
    headers: { "x-test": "override" },
    body: "next",
  };
  assert.equal(
    await (await guarded(new Request(origin), init)).text(),
    "PATCH/override/next",
  );
  await assert.rejects(
    guarded(new Request(origin, init), { method: "DELETE" }),
    /method/,
  );
  const controller = new AbortController();
  const pending = guarded(
    new Request(origin, { ...init, signal: controller.signal }),
  );
  controller.abort();
  await assert.rejects(pending, { name: "AbortError" });
  await assert.rejects(
    guarded(new URL(origin), { ...init, signal: AbortSignal.abort() }),
    { name: "AbortError" },
  );
});

function inventory(ref: string, defs: unknown) {
  const content = { "application/json": { schema: { $ref: ref } } };
  return buildInventory({
    defs,
    paths: {
      "/": { get: { operationId: "get", responses: { 200: { content } } } },
    },
  });
}
test("BPSRUN-147 resolves URI fragments, escaped tokens and strict array indexes", () => {
  const defs = { "a/b~ c": [{ type: "string" }] };
  const path = "#/defs/a~1b~0%20c/";
  assert.equal(
    inventory(path + "0", defs).operations[0]?.responses["200"],
    '{"type":"string"}',
  );
  for (const invalid of ["00", "-", "length", "1", "%", "~2"]) {
    assert.equal(
      inventory(path + invalid, defs).problems[0]?.code,
      "unresolved-schema",
    );
  }
});
test("BPSRUN-147 bounds branching recursion and shared subgraphs while tracking leaf changes", () => {
  const graph = (type: string) => {
    const defs: unknown[] = [];
    for (let i = 0; i < 24; i++) {
      const child = { $ref: "#/defs/" + String(i + 1) };
      defs.push({ properties: { left: child, right: child } });
    }
    defs.push({
      type,
      properties: { parent: { $ref: "#/defs/0" }, other: { $ref: "#/defs/0" } },
    });
    const result = inventory("#/defs/0", defs);
    assert.deepEqual(result.problems, []);
    const schema = result.operations[0]?.responses["200"];
    assert.ok(schema && schema.length < 5000);
    return schema;
  };
  assert.notEqual(graph("number"), graph("string"));
});
test("BPSRUN-146 empty suite reports zero and both compiled suites reach the selected target", async (t) => {
  const api = await startSyntheticApi();
  t.after(() => api.close());
  const out = await mkdtemp(join(tmpdir(), "runner-test-"));
  t.after(() => rm(out, { recursive: true, force: true }));
  assert.equal(
    (await runSuite("dist/tests/no-such-suite.js", out, new URL(api.origin)))
      .total,
    0,
  );
  for (const suite of ["smoke", "api-e2e"]) {
    const count = api.requestCount;
    await promisify(execFile)(process.execPath, ["dist/src/runner/main.js"], {
      env: {
        BPS_BASE_URL: api.origin,
        BPS_OUT_DIR: out,
        BPS_RUN_ID: suite,
        BPS_SUITE: "dist/tests/" + suite + ".test.js",
      },
    });
    assert.equal(api.requestCount - count, 3);
    for (const name of [
      "summary.json",
      "junit.xml",
      "spec.txt",
      ...(suite === "api-e2e" ? ["report.json"] : []),
    ]) {
      assert.ok((await readFile(join(out, suite, name))).length > 0);
    }
  }
});
test("BPSRUN-147 alias loops and excessive chains report unresolved schemas", () => {
  for (const defs of [
    [{ $ref: "#/defs/0" }],
    Array.from({ length: 34 }, (_, i): unknown => ({
      $ref: "#/defs/" + String(i + 1),
    })).concat([{ type: "string" }]),
  ]) {
    assert.equal(
      inventory("#/defs/0", defs).problems[0]?.code,
      "unresolved-schema",
    );
  }
});
test("BPSRUN-146 runner uses the base path and withholds failure payloads", async (t) => {
  const paths: string[] = [];
  const server = createServer((req, res) => {
    paths.push(req.url ?? "");
    res.setHeader("content-type", "application/json");
    res.end('{"secret":"private-fixture"}');
  });
  const origin = await listenOnLoopback(server);
  t.after(() => closeServer(server));
  const out = await mkdtemp(join(tmpdir(), "runner-failure-"));
  t.after(() => rm(out, { recursive: true, force: true }));
  for (const suite of ["smoke", "api-e2e"]) {
    await assert.rejects(
      promisify(execFile)(process.execPath, ["dist/src/runner/main.js"], {
        env: {
          BPS_BASE_URL: origin + "/prefix/",
          BPS_OUT_DIR: out,
          BPS_RUN_ID: suite,
          BPS_SUITE: "dist/tests/" + suite + ".test.js",
        },
      }),
      { code: 1 },
    );
    for (const name of ["junit.xml", "spec.txt"]) {
      assert.doesNotMatch(
        await readFile(join(out, suite, name), "utf8"),
        /private-fixture/,
      );
    }
  }
  assert.equal(paths.length, 6);
  assert.ok(paths.every((path) => path.startsWith("/prefix/")));
});

test("BPSRUN-147 stable fingerprints for reordered shared edges through allOf/0", () => {
  const ref = { $ref: "#/defs/allOf/0" };
  const schema = (properties: unknown) =>
    inventory("#/defs/root", {
      root: { properties },
      allOf: [{ type: "integer" }],
    }).operations[0]?.responses["200"];
  const forward = schema({ a: ref, b: ref });
  assert.match(forward ?? "", /integer/);
  assert.equal(forward, schema({ b: ref, a: ref }));
});
