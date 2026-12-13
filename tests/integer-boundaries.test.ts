// Test classification: unit
// Review status: Not Reviewed
// Evidence: synthetic
// Scope: deterministic integer boundaries against a local fixture without transport.
import assert from "node:assert/strict";
import { it } from "node:test";
import { integerBoundaries } from "../src/suggestions/integer-boundaries.js";

it("checks inclusive limits and adjacent values against a local fixture", () => {
  const fixture = new Set([1, 2, 3]);
  const schema = { type: "integer", minimum: 1, maximum: 3 } as const;
  const cases = integerBoundaries(schema);
  assert.deepEqual(cases, integerBoundaries(schema));
  assert.deepEqual(
    cases.map(({ value }) => value),
    [0, 1, 3, 4],
  );
  for (const { value, expected } of cases) {
    assert.equal(fixture.has(value) ? "accept" : "reject", expected);
  }
});

it("deduplicates a single point and omits unsafe neighbors", () => {
  const limit = Number.MAX_SAFE_INTEGER;
  assert.deepEqual(
    integerBoundaries({ type: "integer", minimum: limit, maximum: limit }),
    [
      { value: limit - 1, expected: "reject" },
      { value: limit, expected: "accept" },
    ],
  );
});

it("refuses inverted, fractional and unbounded limits", () => {
  for (const minimum of [3, 0.5, -Infinity]) {
    assert.throws(
      () => integerBoundaries({ type: "integer", minimum, maximum: 2 }),
      RangeError,
    );
  }
});
