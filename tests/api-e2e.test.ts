// Test classification: e2e
// Review status: Not Reviewed
// Evidence: synthetic
// Scope: API journey cases with stable case IDs run through the generated client and the profile fetch guard against the owned synthetic loopback API or the approved runner target; Dev, UAT and prod-smoke profiles are configured but not exercised here.
import { runnerContext, safeCase } from "./fixtures/runner-context.js";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { mkdir, writeFile, rename } from "node:fs/promises";
import { join } from "node:path";
import { after, before, describe } from "node:test";
import { startSyntheticApi } from "./fixtures/synthetic-api.js";
import type { SyntheticApi } from "./fixtures/synthetic-api.js";
import {
  createApi,
  type components,
  type operations,
} from "../src/generated/synthetic-api/index.js";
import {
  CaseReport,
  createProfileFetch,
  defineCase,
  finishPhaseOne,
  type CoveragePlan,
} from "../src/e2e/phase-one.js";

const plan = {
  getHealth: ["API-HEALTH-001"],
  getWidget: ["API-WIDGET-001", "API-WIDGET-002"],
} as const satisfies CoveragePlan<keyof operations>;

function assertJson(response: Response, status: number) {
  assert.equal(response.status, status);
  assert.equal(
    response.headers.get("content-type")?.split(";")[0],
    "application/json",
  );
}

const resultsDir =
  runnerContext?.outDir ??
  join(import.meta.dirname, "..", "..", ".e2e-results");

describe("Given the synthetic API contract", { timeout: 15_000 }, () => {
  let api: SyntheticApi | undefined;
  let client: ReturnType<typeof createApi>;
  const report = new CaseReport(runnerContext ? "runner" : "local");
  const register = defineCase(report);
  const apiCase: typeof register = (id, title, body) => {
    register(id, title, safeCase(body));
  };

  before(async () => {
    api = runnerContext ? undefined : await startSyntheticApi();
    const baseUrl = runnerContext?.baseUrl ?? api?.origin;
    if (!baseUrl) throw new Error("Missing target");
    const guarded = createProfileFetch({
      name: "local",
      origin: new URL(baseUrl).origin,
      allowedMethods: ["GET"],
    });
    client = createApi({
      baseUrl,
      fetch: guarded,
    });
  });

  after(async () => {
    await api?.close();
    await finishPhaseOne(report, plan, async (payload) => {
      await mkdir(resultsDir, { recursive: true });
      const temporary = join(resultsDir, `report-${process.pid}.tmp`);
      await writeFile(
        temporary,
        JSON.stringify(
          {
            ...payload,
            commit: runnerContext
              ? undefined
              : execFileSync("git", ["rev-parse", "HEAD"], {
                  encoding: "utf8",
                }).trim(),
          },
          null,
          2,
        ),
        {
          flag: "wx",
        },
      );
      await rename(temporary, join(resultsDir, "report.json"));
    });
  });

  apiCase(plan.getHealth[0], "the service reports healthy", async () => {
    const { response, data } = await client.GET("/health");
    assertJson(response, 200);
    assert.deepEqual(data, {
      status: "ok",
      source: "local-synthetic-api",
    } satisfies components["schemas"]["Health"]);
  });

  apiCase(plan.getWidget[0], "a known widget can be read", async () => {
    const widgetId = "widget-1";
    const { response, data } = await client.GET("/widgets/{widgetId}", {
      params: { path: { widgetId } },
    });
    assertJson(response, 200);
    assert.deepEqual(data, {
      id: widgetId,
      name: "Synthetic widget",
      active: true,
    } satisfies components["schemas"]["Widget"]);
  });

  apiCase(
    plan.getWidget[1],
    "a missing widget returns the documented error",
    async () => {
      const { response, error } = await client.GET("/widgets/{widgetId}", {
        params: { path: { widgetId: "missing" } },
      });
      assertJson(response, 404);
      assert.deepEqual(error, {
        error: "not_found",
      } satisfies components["schemas"]["Error"]);
    },
  );
});
