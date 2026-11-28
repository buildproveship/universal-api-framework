// Deterministic draft contract-test suggestions from an operation inventory (RRDAPI-15). Rules only: no AI provider,
// no network, no execution. Each suggestion names the spec version and hash, the source location and the rules
// version, lists missing sample data and unspecified expectations as gaps instead of inventing them, marks risky
// operations, and is an unapproved draft whose execution stays disabled until the customer approves target, action
// and data. A documented HTTP status alone never claims business success.
import type { OperationInfo } from "../versioning/inventory.js";
import { sha256 } from "../versioning/hash.js";
import canonicalize from "canonicalize";

const RULES_VERSION = "1";

const MUTATING = ["POST", "PUT", "PATCH", "DELETE"];
const BUSINESS_GAP = "business outcome is not in the specification";
const LIMITATION =
  "Contract check only: a documented status or schema does not prove business success.";

interface SuggestionInput {
  readonly name: string;
  readonly in: string;
  readonly value: null;
  readonly gap: string;
}

export interface Suggestion {
  /** Stable provenance key: operation identity, rule and status code. Survives regeneration. */
  readonly suggestionId: string;
  readonly kind: "status" | "response-schema" | "gap";
  readonly operationId: string;
  readonly pointer: string;
  readonly specHash: string;
  readonly specVersion: number;
  readonly rulesVersion: string;
  readonly assertion: string;
  readonly requiredFields: readonly string[];
  readonly inputs: readonly SuggestionInput[];
  readonly risks: readonly string[];
  readonly gaps: readonly string[];
  readonly limitations: readonly string[];
  readonly draft: true;
  readonly approved: false;
  readonly execution: "disabled-until-approved";
  /** Hash of the generated content only (not the spec hash), so unchanged cases stay unchanged across versions. */
  readonly contentHash: string;
}

interface Source {
  readonly specHash: string;
  readonly specVersion: number;
}

function risksOf(op: OperationInfo): string[] {
  const risks: string[] = [];
  if (op.security.length > 0) risks.push("authentication");
  if (op.method === "DELETE") risks.push("destructive");
  if (MUTATING.includes(op.method)) risks.push("mutating");
  return risks.sort();
}

function requiredFieldsOf(fingerprint: string): string[] {
  if (fingerprint === "") return [];
  const schema = JSON.parse(fingerprint) as { required?: unknown };
  return Array.isArray(schema.required)
    ? schema.required.filter((r): r is string => typeof r === "string").sort()
    : [];
}

export function generateSuggestions(
  operations: readonly OperationInfo[],
  source: Source,
): Suggestion[] {
  const out: Suggestion[] = [];
  for (const op of operations) {
    const base = {
      operationId: op.id,
      pointer: op.pointer,
      specHash: source.specHash,
      specVersion: source.specVersion,
      rulesVersion: RULES_VERSION,
      inputs: [
        ...op.parameters
          .filter((p) => p.required)
          .map((p) => ({
            name: p.name,
            in: p.in,
            value: null,
            gap: "sample data not supplied",
          })),
        ...(op.requestBody?.required
          ? [
              {
                name: "body",
                in: "body",
                value: null,
                gap: "sample data not supplied",
              },
            ]
          : []),
      ] as SuggestionInput[],
      risks: risksOf(op),
      limitations: [LIMITATION],
      draft: true as const,
      approved: false as const,
      execution: "disabled-until-approved" as const,
    };
    const make = (
      id: string,
      kind: Suggestion["kind"],
      assertion: string,
      requiredFields: string[],
      gaps: string[],
      evidence: string,
    ): Suggestion => ({
      ...base,
      suggestionId: `${op.id}:${id}`,
      kind,
      assertion,
      requiredFields,
      gaps,
      contentHash: sha256(
        canonicalize({
          id,
          assertion,
          requiredFields,
          gaps,
          evidence,
          inputs: base.inputs,
          risks: base.risks,
        }) ?? "",
      ),
    });

    const codes = Object.keys(op.responses).sort();
    if (codes.length === 0) {
      out.push(
        make(
          "gap",
          "gap",
          "No test proposed",
          [],
          ["no documented response to assert on"],
          "",
        ),
      );
      continue;
    }
    for (const code of codes) {
      const fingerprint = op.responses[code] ?? "";
      out.push(
        make(
          `status:${code}`,
          "status",
          `responds with HTTP ${code}`,
          [],
          [BUSINESS_GAP],
          code,
        ),
      );
      if (fingerprint !== "") {
        out.push(
          make(
            `schema:${code}`,
            "response-schema",
            `HTTP ${code} body matches the documented schema`,
            requiredFieldsOf(fingerprint),
            [BUSINESS_GAP],
            fingerprint,
          ),
        );
      }
    }
  }
  return out.sort((a, b) =>
    a.suggestionId < b.suggestionId
      ? -1
      : a.suggestionId > b.suggestionId
        ? 1
        : 0,
  );
}
