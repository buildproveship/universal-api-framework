// Test classification: unit
// Review status: Not Reviewed
// Evidence: synthetic
// Scope: shared redaction rules for local diagnostics and evidence without network access.
import assert from "node:assert/strict";
import { it } from "node:test";
import { createRedactor } from "../src/redaction.js";
import { redactBody, redactHeaders } from "../src/report/redact.js";

it("rejects sensitive field names even when explicitly allowed", () => {
  assert.deepEqual(redactBody('{"password":"abc"}', ["password"]), {
    status: "redacted",
    body: { password: "[redacted]" },
  });
});

it("masks bearer values in allowlisted headers and nested diagnostics", () => {
  const value = "Bearer synthetic";
  assert.deepEqual(redactHeaders({ Accept: value }), { accept: "[redacted]" });
  assert.deepEqual(createRedactor([])([value]), ["[REDACTED]"]);
});

it("masks longer configured credentials before their prefixes", () => {
  const redact = createRedactor(["sample", "sample-long"]);
  assert.equal(redact("value sample-long"), "value [REDACTED]");
});
