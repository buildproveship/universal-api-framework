// Test classification: integration
// Review status: Not Reviewed
// Evidence: synthetic
// Scope: offline OpenAPI 3.0 document-schema validation through validateDocumentSchema() and inspectInput() with the pinned libraries and synthetic documents; it does not prove full specification conformance.
import type { PreflightPolicy } from "../../src/intake/preflight.js";
export const policy: PreflightPolicy = {
  maxBytes: 16_384,
  maxDepth: 20,
  maxNodes: 500,
  maxReferences: 10,
  timeoutMs: 5_000,
  workerHeapMb: 32,
  workerStackMb: 4,
  allowedOpenApiVersions: [
    "3.0.0",
    "3.0.1",
    "3.0.2",
    "3.0.3",
    "3.0.4",
    "3.1.0",
  ],
};
export const document = (openapi = "3.0.3") => ({
  openapi,
  info: { title: "Synthetic", version: "1" },
  paths: {},
  components: {
    schemas: {
      Item: { type: "string" },
      Alias: { $ref: "#/components/schemas/Item" },
    },
  },
});
export const success = {
  status: "document-schema-passed",
  documentSchemaValidated: true,
  specificationConformanceValidated: false,
  importApproved: false,
  executionAuthorized: false,
};
