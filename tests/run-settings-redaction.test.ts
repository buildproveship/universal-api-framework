// Test classification: unit
// Review status: Not Reviewed
// Evidence: synthetic
// Scope: redaction of sensitive header, cookie, key and literal values in diagnostics; it does not inspect real traffic.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createRedactor } from "../src/run-settings/index.js";

describe("Given diagnostics that contain authentication values", () => {
  const redact = createRedactor(["resolved-secret-123"]);

  it("When headers and cookies are redacted, then their values are omitted", () => {
    const out = redact({
      headers: {
        Authorization: "Bearer abc",
        Cookie: "sid=1",
        "X-Api-Key": "k",
        Accept: "application/json",
      },
      password: "p",
    });

    assert.deepEqual(out, {
      headers: {
        Authorization: "[REDACTED]",
        Cookie: "[REDACTED]",
        "X-Api-Key": "[REDACTED]",
        Accept: "application/json",
      },
      password: "[REDACTED]",
    });
  });

  it("When a resolved credential value appears inside free text or nested data, then it is replaced", () => {
    const out = redact({
      note: "sent token resolved-secret-123 to host",
      list: ["resolved-secret-123", 4],
    });

    assert.deepEqual(out, {
      note: "sent token [REDACTED] to host",
      list: ["[REDACTED]", 4],
    });
  });

  it("When redaction runs, then the input is not mutated", () => {
    const original = { headers: { Authorization: "Bearer abc" } };

    redact(original);

    assert.equal(original.headers.Authorization, "Bearer abc");
  });
});
