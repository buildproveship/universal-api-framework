import {
  AstBuilder,
  Parser,
  GherkinClassicTokenMatcher,
} from "@cucumber/gherkin";
import { IdGenerator } from "@cucumber/messages";
import { parseExactOrigin } from "../net/origin-policy.js";
import { withErrorCode } from "../shared/error-code.js";
import { z } from "zod";
import {
  approveRequest,
  resolveCredentials,
  type RunSettingsSnapshot,
  type LeaseClient,
  type LeaseOutcome,
} from "../run-settings/index.js";
const name = z.string().regex(/^[A-Za-z][A-Za-z0-9_-]{0,29}$/);
const flow = z.strictObject({
  scenario: name,
  credential: name,
  record: name,
  expected: z.boolean(),
});
type Flow = z.infer<typeof flow>;
export function featureText(input: Flow) {
  const f = flow.parse(input);
  return `Feature: Local records
  Scenario: ${f.scenario}
    Given login with ${f.credential}
    When I simulate creating ${f.record}
    Then active is ${String(f.expected)}
`;
}
export function readFeature(text: string) {
  let code = "ERR_FEATURE_INVALID_SYNTAX";
  try {
    if (text.length > 4096) {
      code = "ERR_FEATURE_TOO_LARGE";
      throw new Error();
    }
    const parser = new Parser(
      new AstBuilder(IdGenerator.incrementing()),
      new GherkinClassicTokenMatcher(),
    );
    const scenario = parser.parse(text).feature?.children[0]?.scenario;
    const [login, write, check] = scenario?.steps ?? [];
    code = "ERR_FEATURE_VALIDATION_ERROR";
    const parsed = flow.parse({
      scenario: scenario?.name,
      credential: login?.text.slice("login with ".length),
      record: write?.text.slice("I simulate creating ".length),
      expected: check?.text === "active is true",
    });
    if (featureText(parsed) === text) return parsed;
    code = "ERR_FEATURE_MISMATCH";
  } catch {
    // Parser diagnostics may echo input; expose only a static error code.
  }
  throw withErrorCode(new Error("Unsupported feature"), code);
}
interface Ports {
  reviewVersion: number;
  leaseVersion: number;
  lease: LeaseClient;
  env: Readonly<Record<string, string | undefined>>;
  simulate(input: {
    authorization: string;
    leaseId: string;
    signal: AbortSignal;
  }): Promise<{ active: boolean }>;
}
export async function simulateFeature(
  text: string,
  snapshot: RunSettingsSnapshot,
  origin: string,
  ports: Ports,
  signal: AbortSignal,
) {
  const f = readFeature(text);
  if (signal.aborted) return "cancelled";
  if (
    ports.reviewVersion !== 1 ||
    ports.leaseVersion !== 1 ||
    !snapshot.bindings.some((b) => b.caseId === f.scenario) ||
    snapshot.environment !== "nonproduction" ||
    !snapshot.customerExecutionApproved ||
    !parseExactOrigin(origin, {
      protocols: ["http:"],
      loopback: "ipv4-only",
    }) ||
    !approveRequest(snapshot, { url: origin, method: "POST" }).allowed ||
    !snapshot.dataRefs.some((d) => d.id === f.record) ||
    !snapshot.credentialRefs.some((c) => c.name === f.credential)
  )
    return "blocked";
  const credentials = resolveCredentials(snapshot, ports.env);
  const value = credentials.ok ? credentials.values[f.credential] : undefined;
  if (!value || /[\r\n]/.test(value)) return "blocked";
  const cancelled = () => signal.aborted;
  let outcome: LeaseOutcome = "failed";
  try {
    const lease = await ports.lease.reserve(f.record, snapshot.scope);
    if (lease.status !== "reserved") return "blocked";
    try {
      if (!cancelled() && lease.leaseId) {
        const result = await ports
          .simulate({
            authorization: "Bearer " + value,
            leaseId: lease.leaseId,
            signal,
          })
          .catch(() => undefined);
        if (!result) return cancelled() ? "cancelled" : "error";
        outcome = result.active === f.expected ? "succeeded" : "failed";
      }
    } finally {
      if (cancelled()) outcome = "cancelled";
      await ports.lease.release(lease.leaseId, outcome);
    }
    return outcome;
  } catch {
    return "error";
  }
}
