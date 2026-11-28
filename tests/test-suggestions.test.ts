// Test classification: unit
// Review status: Not Reviewed
// Evidence: synthetic
// Scope: deterministic draft contract-test suggestions from an operation inventory and their reconciliation against a changed specification; does not write to Test Management or Test Data Management, execute anything or involve an AI provider.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildInventory } from "../src/versioning/inventory.js";
import { generateSuggestions } from "../src/suggestions/generate.js";
import { reconcileSuggestions } from "../src/suggestions/reconcile.js";
import type { ReviewedSuggestion } from "../src/suggestions/reconcile.js";

const widgetSchema = {
  type: "object",
  required: ["id"],
  properties: { id: { type: "string" } },
};
const doc = (overrides: Record<string, unknown> = {}) => ({
  openapi: "3.0.3",
  info: { title: "S", version: "1.0.0" },
  security: [],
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
        responses: {
          "200": {
            description: "ok",
            content: { "application/json": { schema: widgetSchema } },
          },
          "404": { description: "missing" },
        },
      },
      delete: {
        operationId: "deleteWidget",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        security: [{ bearer: [] }],
        responses: { "204": { description: "gone" } },
      },
    },
  },
  ...overrides,
});
const source = { specHash: "a".repeat(64), specVersion: 1 };
const suggest = (d = doc()) =>
  generateSuggestions(buildInventory(d).operations, source);
const byId = <T extends { suggestionId: string }>(
  items: readonly T[],
  id: string,
): T | undefined => items.find((s) => s.suggestionId === id);

describe("Given an operation inventory", () => {
  it("When suggestions are generated, then each documented status and response schema becomes a draft with spec hash, source location and rules version", () => {
    const suggestions = suggest();
    const status = byId(suggestions, "getWidget:status:200");

    assert.ok(status);
    assert.equal(status.specHash, source.specHash);
    assert.equal(status.specVersion, 1);
    assert.equal(status.pointer, "#/paths/~1widgets~1{id}/get");
    assert.equal(status.rulesVersion, "1");
    assert.match(status.assertion, /200/);
    const schema = byId(suggestions, "getWidget:schema:200");
    assert.ok(schema);
    assert.deepEqual(schema.requiredFields, ["id"]);
    assert.ok(byId(suggestions, "getWidget:status:404"));
    assert.equal(byId(suggestions, "getWidget:schema:404"), undefined);
  });

  it("When generated twice from the same input, then the output is identical and ordered by ID", () => {
    const a = suggest();
    const b = suggest();

    assert.deepEqual(a, b);
    assert.deepEqual(
      a.map((s) => s.suggestionId),
      [...a.map((s) => s.suggestionId)].sort(),
    );
  });

  it("When a suggestion is inspected, then it is an unapproved draft whose execution is disabled", () => {
    for (const s of suggest()) {
      assert.equal(s.draft, true);
      assert.equal(s.approved, false);
      assert.equal(s.execution, "disabled-until-approved");
    }
  });

  it("When required inputs have no sample data, then they are listed as gaps and no value is invented", () => {
    const status = byId(suggest(), "getWidget:status:200");
    assert.ok(status);

    assert.deepEqual(status.inputs, [
      { name: "id", in: "path", value: null, gap: "sample data not supplied" },
    ]);
    assert.ok(
      status.gaps.includes("business outcome is not in the specification"),
    );
  });

  it("When an operation changes data, needs authentication or deletes, then the risk is marked", () => {
    const del = byId(suggest(), "deleteWidget:status:204");

    assert.deepEqual(del?.risks, ["authentication", "destructive", "mutating"]);
    assert.deepEqual(byId(suggest(), "getWidget:status:200")?.risks, []);
  });

  it("When the operation has no documented response, then a single gap suggestion explains why nothing is proposed", () => {
    const d = doc({
      paths: { "/x": { get: { operationId: "x", responses: {} } } },
    });
    const out = suggest(d);

    assert.deepEqual(
      out.map((s) => s.suggestionId),
      ["x:gap"],
    );
    assert.match(out[0]?.gaps.join(" ") ?? "", /no documented response/);
  });
});

describe("Given suggestions from a previous and a changed specification", () => {
  const previous = (): ReviewedSuggestion[] =>
    suggest().map((s) => ({ ...s, review: { status: "approved" as const } }));

  it("When nothing changed, then everything is unchanged and approvals stay", () => {
    const result = reconcileSuggestions(previous(), suggest());

    assert.deepEqual(result.added, []);
    assert.deepEqual(result.removed, []);
    assert.deepEqual(result.changed, []);
    assert.ok(result.merged.every((s) => s.review?.status === "approved"));
  });

  it("When a response schema changes, then the case is changed and its approval becomes stale", () => {
    const changed = doc();
    (
      changed.paths["/widgets/{id}"].get.responses["200"].content[
        "application/json"
      ] as { schema: unknown }
    ).schema = {
      ...widgetSchema,
      required: ["id", "name"],
      properties: { id: { type: "string" }, name: { type: "string" } },
    };
    const result = reconcileSuggestions(previous(), suggest(changed));

    assert.deepEqual(result.changed, ["getWidget:schema:200"]);
    assert.equal(
      byId(result.merged, "getWidget:schema:200") &&
        result.merged.find((s) => s.suggestionId === "getWidget:schema:200")
          ?.review?.status,
      "stale",
    );
    assert.equal(
      result.merged.find((s) => s.suggestionId === "getWidget:status:200")
        ?.review?.status,
      "approved",
    );
  });

  it("When an operation is added or removed, then new cases are drafts and removed ones are listed, not deleted silently", () => {
    const next = doc();
    delete (next.paths["/widgets/{id}"] as Record<string, unknown>).delete;
    (next.paths as Record<string, unknown>)["/new"] = {
      get: {
        operationId: "newOp",
        responses: { "200": { description: "ok" } },
      },
    };
    const result = reconcileSuggestions(previous(), suggest(next));

    assert.deepEqual(result.added, ["newOp:status:200"]);
    assert.deepEqual(result.removed, ["deleteWidget:status:204"]);
    assert.equal(
      result.merged.find((s) => s.suggestionId === "newOp:status:200")?.review,
      undefined,
    );
  });

  it("When the customer edited a case, then the edit survives regeneration and a changed case still needs fresh review", () => {
    const prior = previous().map((s) =>
      s.suggestionId === "getWidget:schema:200"
        ? { ...s, edit: { assertion: "customer wording" } }
        : s,
    );
    const changed = doc();
    (
      changed.paths["/widgets/{id}"].get.responses["200"].content[
        "application/json"
      ] as { schema: unknown }
    ).schema = {
      type: "object",
      required: ["id", "name"],
      properties: { id: { type: "string" }, name: { type: "string" } },
    };
    const merged = reconcileSuggestions(prior, suggest(changed)).merged.find(
      (s) => s.suggestionId === "getWidget:schema:200",
    );

    assert.equal(merged?.edit?.assertion, "customer wording");
    assert.equal(merged.review?.status, "stale");
  });
});
