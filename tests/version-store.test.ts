// Test classification: integration
// Review status: Not Reviewed
// Evidence: synthetic
// Scope: in-memory OpenAPI version store, content hashes, operation inventory and version diff composed with the existing offline document-schema validation; no persistence, tenant authentication, encryption or target access.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sha256 } from "../src/versioning/hash.js";
import { OpenApiVersionStore } from "../src/versioning/version-store.js";
import type { PreflightPolicy } from "../src/intake/preflight.js";

const policy: PreflightPolicy = {
  maxBytes: 65_536,
  maxDepth: 30,
  maxNodes: 2_000,
  maxReferences: 20,
  timeoutMs: 10_000,
  workerHeapMb: 64,
  workerStackMb: 4,
  allowedOpenApiVersions: ["3.0.3"],
};

import { spec } from "./fixtures/version-spec.js";
const scopeA = { tenantId: "tenant-a", applicationId: "app-1" };
const scopeB = { tenantId: "tenant-b", applicationId: "app-1" };
const meta = {
  filename: "api.json",
  importer: "importer-1",
  format: "json" as const,
};

describe("Given the in-memory version store", () => {
  it("When a valid document is imported, then an immutable version records filename, declared version, time, importer, both hashes and the parser and normalization versions", async () => {
    const store = new OpenApiVersionStore(policy);
    const now = new Date("2026-11-28T00:00:00Z");
    const result = await store.import(scopeA, { ...meta, source: spec(), now });

    assert.equal(result.status, "created");
    const v = result.version;
    assert.equal(v.versionNumber, 1);
    assert.equal(v.filename, "api.json");
    assert.equal(v.declaredApiVersion, "1.0.0");
    assert.equal(v.importedAt, now.toISOString());
    assert.equal(v.importer, "importer-1");
    assert.equal(v.originalHash, sha256(spec()));
    assert.match(v.normalizedHash, /^[0-9a-f]{64}$/);
    assert.match(v.parserVersion, /^json-schema-ref-parser@\d+\.\d+\.\d+/);
    assert.equal(v.normalizationVersion, "1");
    assert.ok(Object.isFrozen(v));
  });

  it("When identical content is imported again, then no new version is created", async () => {
    const store = new OpenApiVersionStore(policy);
    await store.import(scopeA, {
      ...meta,
      source: spec(),
      now: new Date(),
    });
    const again = await store.import(scopeA, {
      ...meta,
      filename: "renamed.json",
      source: JSON.stringify(
        Object.fromEntries(
          Object.entries(
            JSON.parse(spec()) as Record<string, unknown>,
          ).reverse(),
        ),
      ),
      now: new Date(),
    });

    assert.equal(again.status, "unchanged");
    assert.equal(store.list(scopeA).length, 1);
    assert.equal(again.version.versionNumber, 1);
  });

  it("When changed content is imported, then a new version is created, earlier versions are unchanged and the diff lists the affected operations", async () => {
    const store = new OpenApiVersionStore(policy);
    await store.import(scopeA, { ...meta, source: spec(), now: new Date() });
    const before = store.list(scopeA)[0];
    const changed = spec({
      paths: {
        "/widgets/{id}": {
          get: {
            operationId: "getWidget",
            parameters: [
              {
                name: "id",
                in: "path",
                required: true,
                schema: { type: "string" },
              },
            ],
            responses: { "200": { description: "ok" } },
          },
        },
      },
    });
    const second = await store.import(scopeA, {
      ...meta,
      source: changed,
      now: new Date(),
    });

    assert.equal(second.status, "created");
    assert.equal(store.list(scopeA).length, 2);
    assert.deepEqual(store.list(scopeA)[0], before);
    const diff = store.diff(scopeA, 1, 2);
    assert.equal(diff?.changed[0]?.id, "getWidget");
  });

  it("When another tenant asks for a version, inventory or diff, then it gets nothing and learns nothing", async () => {
    const store = new OpenApiVersionStore(policy);
    await store.import(scopeA, { ...meta, source: spec(), now: new Date() });

    assert.deepEqual(store.list(scopeB), []);
    assert.equal(store.get(scopeB, 1), undefined);
    assert.equal(store.inventory(scopeB, 1), undefined);
    assert.equal(store.diff(scopeB, 1, 1), undefined);
  });

  it("When the document is rejected, then the result carries only a failure code and no document text", async () => {
    const store = new OpenApiVersionStore(policy);
    const secret = "sk_live_SYNTHETIC_SECRET_VALUE";
    const result = await store.import(scopeA, {
      ...meta,
      source: `{"openapi":"3.0.3","info":{"title":"${secret}"},`,
      now: new Date(),
    });

    assert.equal(result.status, "rejected");
    assert.ok(!JSON.stringify(result).includes(secret));
    assert.equal(store.list(scopeA).length, 0);
  });

  it("When an unsupported OpenAPI version is imported, then it is rejected, not accepted silently", async () => {
    const store = new OpenApiVersionStore(policy);
    const result = await store.import(scopeA, {
      ...meta,
      source: spec().replace("3.0.3", "3.0.4"),
      now: new Date(),
    });

    assert.equal(result.status, "rejected");
  });
});
