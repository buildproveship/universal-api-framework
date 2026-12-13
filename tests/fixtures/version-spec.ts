// Test classification: integration
// Review status: Not Reviewed
// Evidence: synthetic
// Scope: in-memory OpenAPI version store, content hashes, operation inventory and version diff composed with the existing offline document-schema validation; no persistence, tenant authentication, encryption or target access.
interface Spec {
  paths: Record<string, unknown>;
  components?: Record<string, unknown>;
  security?: unknown[];
}
export const spec = (overrides: Partial<Spec> = {}): string =>
  JSON.stringify({
    openapi: "3.0.3",
    info: { title: "Synthetic", version: "1.0.0" },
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
    components: {
      schemas: {
        Widget: {
          type: "object",
          required: ["id"],
          properties: { id: { type: "string" } },
        },
      },
    },
    ...overrides,
  });
