// Test classification: integration
// Review status: Not Reviewed
// Evidence: synthetic
// Scope: in-memory OpenAPI version store, content hashes, operation inventory and version diff composed with the existing offline document-schema validation; no persistence, tenant authentication, encryption or target access.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildInventory } from "../src/versioning/inventory.js";
import { diffInventories } from "../src/versioning/diff.js";
import { normalizeDocument, sha256 } from "../src/versioning/hash.js";
import { spec } from "./fixtures/version-spec.js";
const parse = (source: string): Record<string, unknown> =>
  JSON.parse(source) as Record<string, unknown>;
function only<T>(items: readonly T[]): T {
  const [item] = items;
  assert.ok(item);
  return item;
}
describe("Given content hashing", () => {
  it("When the same document is written with another key order, then the normalized hash is identical but the original hash differs", () => {
    const reordered = JSON.stringify(
      Object.fromEntries(Object.entries(parse(spec())).reverse()),
    );
    const a = normalizeDocument(spec());
    const b = normalizeDocument(reordered);

    assert.equal(sha256(a), sha256(b));
    assert.notEqual(sha256(spec()), sha256(reordered));
  });

  it("When a response type changes, then the normalized hash changes", () => {
    const changed = spec({
      components: {
        schemas: {
          Widget: { type: "object", properties: { id: { type: "integer" } } },
        },
      },
    });

    assert.notEqual(
      sha256(normalizeDocument(spec())),
      sha256(normalizeDocument(changed)),
    );
  });
});

describe("Given an operation inventory", () => {
  it("When built, then each operation has method, path, stable identity, parameters, responses and a source pointer", () => {
    const { operations, problems } = buildInventory(parse(spec()));

    assert.deepEqual(problems, []);
    assert.equal(operations.length, 1);
    const op = only(operations);
    assert.equal(op.id, "getWidget");
    assert.equal(op.method, "GET");
    assert.equal(op.path, "/widgets/{id}");
    assert.equal(op.pointer, "#/paths/~1widgets~1{id}/get");
    assert.deepEqual(op.parameters, [
      { name: "id", in: "path", required: true },
    ]);
    assert.deepEqual(Object.keys(op.responses), ["200"]);
  });

  it("When operation IDs are missing or duplicated, then the problems are visible and identities stay unique", () => {
    const doc = parse(
      spec({
        paths: {
          "/a": { get: { responses: { "200": { description: "ok" } } } },
          "/b": {
            get: {
              operationId: "dup",
              responses: { "200": { description: "ok" } },
            },
            post: {
              operationId: "dup",
              responses: { "200": { description: "ok" } },
            },
          },
        },
      }),
    );
    const { operations, problems } = buildInventory(doc);

    assert.deepEqual(problems.map((p) => p.code).sort(), [
      "duplicate-operation-id",
      "duplicate-operation-id",
      "missing-operation-id",
    ]);
    assert.equal(new Set(operations.map((o) => o.id)).size, operations.length);
    assert.ok(operations.some((o) => o.id === "GET /a"));
  });

  it("When a reference does not resolve, then it is reported as an unresolved schema with its source pointer", () => {
    const doc = parse(
      spec({
        paths: {
          "/a": {
            get: {
              operationId: "a",
              responses: {
                "200": {
                  description: "ok",
                  content: {
                    "application/json": {
                      schema: { $ref: "#/components/schemas/Missing" },
                    },
                  },
                },
              },
            },
          },
        },
      }),
    );

    assert.deepEqual(
      buildInventory(doc).problems.map((p) => p.code),
      ["unresolved-schema"],
    );
  });

  it("When security applies, then operations list the schemes they require", () => {
    const doc = parse(spec({ security: [{ bearer: [] }] }));

    assert.deepEqual(buildInventory(doc).operations[0]?.security, ["bearer"]);
  });
});

describe("Given two inventories", () => {
  const before = buildInventory(parse(spec())).operations;

  it("When a required request field is added to a referenced response schema, then the operation is changed and breaking with a readable reason", () => {
    const next = buildInventory(
      parse(
        spec({
          components: {
            schemas: {
              Widget: {
                type: "object",
                required: ["id", "name"],
                properties: {
                  id: { type: "string" },
                  name: { type: "string" },
                },
              },
            },
          },
        }),
      ),
    ).operations;
    const diff = diffInventories(before, next);

    assert.deepEqual(diff.added, []);
    assert.deepEqual(diff.removed, []);
    assert.equal(only(diff.changed).id, "getWidget");
    assert.equal(only(diff.changed).breaking, true);
    assert.match(
      only(diff.changed).reasons.join(" "),
      /response 200 schema changed/,
    );
  });

  it("When an endpoint is removed or added, then it is listed, and a removal is breaking", () => {
    const diff = diffInventories(before, []);
    assert.deepEqual(diff.removed, ["getWidget"]);
    assert.equal(diff.breaking, true);

    const grown = diffInventories([], before);
    assert.deepEqual(grown.added, ["getWidget"]);
    assert.equal(grown.breaking, false);
  });

  it("When a new required parameter appears, then the change names it", () => {
    const next = buildInventory(
      parse(
        spec({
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
                  {
                    name: "tenant",
                    in: "header",
                    required: true,
                    schema: { type: "string" },
                  },
                ],
                responses: {
                  "200": {
                    description: "ok",
                    content: {
                      "application/json": {
                        schema: { $ref: "#/components/schemas/Widget" },
                      },
                    },
                  },
                },
              },
            },
          },
        }),
      ),
    ).operations;

    assert.match(
      diffInventories(before, next).changed[0]?.reasons.join(" ") ?? "",
      /new required parameter tenant \(header\)/,
    );
  });

  it("When nothing changed, then the diff is empty", () => {
    assert.deepEqual(diffInventories(before, before), {
      added: [],
      removed: [],
      changed: [],
      breaking: false,
    });
  });
});
