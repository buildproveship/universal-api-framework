// Test classification: integration
// Review status: Not Reviewed
// Evidence: synthetic
// Scope: Given/When/Then smoke requests through the guarded fetch client to the synthetic API or the runner-approved target (GET only).
import { runnerContext, safeCase } from "./fixtures/runner-context.js";
import { createProfileFetch } from "../src/e2e/profile-fetch.js";
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { startSyntheticApi } from "./fixtures/synthetic-api.js";
import type { SyntheticApi } from "./fixtures/synthetic-api.js";
import { createLocalHttpClient } from "./http-client.js";

describe("Given the synthetic API contract", { timeout: 15_000 }, () => {
  let api: SyntheticApi | undefined;
  let client: ReturnType<typeof createLocalHttpClient>;

  before(async () => {
    if (runnerContext) {
      const { baseUrl } = runnerContext;
      const guarded = createProfileFetch({
        name: "local",
        origin: new URL(baseUrl).origin,
        allowedMethods: ["GET"],
      });
      client = {
        request: (path, init) => guarded(baseUrl + String(path), init),
      };
      return;
    }
    api = await startSyntheticApi();
    client = createLocalHttpClient(api.origin);
  });

  after(async () => {
    await api?.close();
  });

  const smoke = (title: string, body: () => Promise<void>) => {
    it(title, safeCase(body));
  };
  function request(path: string, method = "GET"): Promise<Response> {
    return client.request(path, { method });
  }

  smoke(
    "When health is requested, then it returns HTTP 200 and identifies the synthetic service",
    async () => {
      const response = await request("/health");

      assert.equal(response.status, 200);
      assert.match(
        response.headers.get("content-type") ?? "",
        /^application\/json\b/,
      );
      assert.deepEqual(await response.json(), {
        status: "ok",
        source: "local-synthetic-api",
      });
    },
  );

  smoke(
    "When a known widget is requested, then it returns HTTP 200 and the exact fixture data",
    async () => {
      const response = await request("/widgets/widget-1");

      assert.equal(response.status, 200);
      assert.match(
        response.headers.get("content-type") ?? "",
        /^application\/json\b/,
      );
      assert.deepEqual(await response.json(), {
        id: "widget-1",
        name: "Synthetic widget",
        active: true,
      });
    },
  );

  smoke(
    "When an unknown widget is requested, then it returns HTTP 404 and a not-found error",
    async () => {
      const response = await request("/widgets/missing");

      assert.equal(response.status, 404);
      assert.equal(response.ok, false);
      assert.match(
        response.headers.get("content-type") ?? "",
        /^application\/json\b/,
      );
      assert.deepEqual(await response.json(), { error: "not_found" });
    },
  );

  if (!runnerContext)
    smoke(
      "When a write is attempted, then it returns HTTP 405 with the allowed method and an error",
      async () => {
        const response = await request("/widgets/widget-1", "POST");

        assert.equal(response.status, 405);
        assert.equal(response.ok, false);
        assert.equal(response.headers.get("allow"), "GET");
        assert.match(
          response.headers.get("content-type") ?? "",
          /^application\/json\b/,
        );
        assert.deepEqual(await response.json(), {
          error: "method_not_allowed",
        });
      },
    );
});
