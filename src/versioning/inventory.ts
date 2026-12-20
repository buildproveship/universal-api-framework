// Operation inventory of a validated OpenAPI 3.0 document: every operation with a stable identity, its parameters,
// request body, response schemas and authentication requirements, each traceable to a source pointer. Nothing here
// calls the documented servers. Local references are resolved by reading the document only.
import canonicalize from "canonicalize";
import {
  INVALID_POINTER_ESCAPE,
  escapePointer,
  unescapePointer,
} from "../shared/json-pointer.js";

interface ParameterInfo {
  readonly name: string;
  readonly in: string;
  readonly required: boolean;
}

export interface OperationInfo {
  /** operationId when present and unique, otherwise `METHOD path`. */
  readonly id: string;
  readonly method: string;
  readonly path: string;
  /** JSON Pointer fragment of the operation in the source document. */
  readonly pointer: string;
  readonly parameters: readonly ParameterInfo[];
  readonly requestBody?: {
    readonly required: boolean;
    readonly schema: string;
  };
  /** Status code to the canonical text of its resolved JSON schema ("" when the response has no body). */
  readonly responses: Readonly<Record<string, string>>;
  readonly security: readonly string[];
  /**
   * Full OpenAPI Security Requirement Objects (array items are logical OR; keys
   * within an item are logical AND with sorted, deduplicated OAuth scope names).
   * Preserves empty `{}` optional-auth alternatives alongside the existing `security` scheme-name list.
   */
  readonly securityRequirements?: readonly Readonly<
    Record<string, readonly string[]>
  >[];
}

export interface InventoryProblem {
  readonly code:
    "missing-operation-id" | "duplicate-operation-id" | "unresolved-schema";
  readonly pointer: string;
}

type Json = Record<string, unknown>;

export const OPENAPI_METHODS = [
  "get",
  "put",
  "post",
  "delete",
  "options",
  "head",
  "patch",
  "trace",
] as const;
const MAX_REF_DEPTH = 32;

const isObject = (value: unknown): value is Json =>
  value !== null && typeof value === "object" && !Array.isArray(value);

function lookup(root: Json, ref: string): unknown {
  if (!ref.startsWith("#")) return undefined;
  let path: string;
  try {
    path = decodeURIComponent(ref.slice(1));
  } catch {
    return undefined;
  }
  if (path === "") return root;
  if (!path.startsWith("/") || INVALID_POINTER_ESCAPE.test(path))
    return undefined;
  let node: unknown = root;
  for (const token of path.slice(1).split("/").map(unescapePointer)) {
    if (Array.isArray(node)) {
      if (
        !/^(0|[1-9]\d*)$/.test(token) ||
        Number(token) >= node.length ||
        !Object.hasOwn(node, token)
      )
        return undefined;
      node = node[Number(token)];
    } else {
      if (!isObject(node) || !Object.hasOwn(node, token)) return undefined;
      node = node[token];
    }
  }
  return node;
}

// Follow only the envelope's own reference chain. Each media schema gets an independent traversal.
function resolve(
  root: Json,
  node: unknown,
  pointer: string,
  problems: InventoryProblem[],
): unknown {
  const visiting = new Set<string>();
  while (isObject(node) && typeof node.$ref === "string") {
    const ref: string = node.$ref;
    if (visiting.has(ref) || visiting.size >= MAX_REF_DEPTH) {
      node = undefined;
      break;
    }
    visiting.add(ref);
    node = lookup(root, ref);
  }
  if (node === undefined && visiting.size)
    problems.push({ code: "unresolved-schema", pointer });
  return node;
}

// Expand each referenced object once. Keeping back edges compact also bounds JSON serialization of diamonds.
function fingerprint(
  root: Json,
  schema: unknown,
  pointer: string,
  problems: InventoryProblem[],
): string {
  const expanded = new WeakSet();
  function visit(node: unknown, depth: number, refs: number): unknown {
    if (depth >= 256 || refs > MAX_REF_DEPTH) {
      problems.push({ code: "unresolved-schema", pointer });
      return null;
    }
    if (Array.isArray(node))
      return node.map((child) => visit(child, depth + 1, refs));
    if (!isObject(node)) return node;
    if (typeof node.$ref === "string") {
      const target = resolve(root, node, pointer, problems);
      if (
        target === undefined ||
        (typeof target === "object" && target !== null && expanded.has(target))
      )
        return { $ref: node.$ref };
      if (typeof target === "object" && target !== null) expanded.add(target);
      return visit(target, depth + 1, refs + 1);
    }
    return Object.fromEntries(
      Object.keys(node)
        .sort()
        .map((key) => [key, visit(node[key], depth + 1, refs)]),
    );
  }
  return canonicalize(visit(schema, 0, 0)) ?? "";
}

function jsonSchema(
  root: Json,
  content: unknown,
  pointer: string,
  problems: InventoryProblem[],
): string {
  if (!isObject(content)) return "";
  const media = content["application/json"] ?? Object.values(content)[0];
  if (!isObject(media) || media.schema === undefined) return "";
  return fingerprint(root, media.schema, `${pointer}/content`, problems);
}

function securityRequirementsOf(
  requirements: unknown,
): readonly Readonly<Record<string, readonly string[]>>[] {
  if (!Array.isArray(requirements)) return [];
  return requirements.filter(isObject).map((entry) => {
    const normalized: Record<string, readonly string[]> = {};
    for (const key of Object.keys(entry).sort()) {
      const rawScopes = entry[key];
      normalized[key] = Array.isArray(rawScopes)
        ? [
            ...new Set(
              rawScopes.filter((s): s is string => typeof s === "string"),
            ),
          ].sort()
        : [];
    }
    return normalized;
  });
}

function securityNames(requirements: unknown): string[] {
  if (!Array.isArray(requirements)) return [];
  return [
    ...new Set(requirements.filter(isObject).flatMap((r) => Object.keys(r))),
  ].sort();
}

export function buildInventory(doc: Json): {
  operations: OperationInfo[];
  problems: InventoryProblem[];
} {
  const problems: InventoryProblem[] = [];
  const drafts: { op: Json; method: string; path: string; pointer: string }[] =
    [];
  const paths = isObject(doc.paths) ? doc.paths : {};
  for (const [path, item] of Object.entries(paths)) {
    if (!isObject(item)) continue;
    for (const method of OPENAPI_METHODS.filter((m) => isObject(item[m]))) {
      drafts.push({
        op: item[method] as Json,
        method: method.toUpperCase(),
        path,
        pointer: `#/paths/${escapePointer(path)}/${method}`,
      });
    }
  }

  const counts = new Map<string, number>();
  for (const { op } of drafts) {
    if (typeof op.operationId === "string") {
      counts.set(op.operationId, (counts.get(op.operationId) ?? 0) + 1);
    }
  }

  const operations = drafts.map(
    ({ op, method, path, pointer }): OperationInfo => {
      const declared =
        typeof op.operationId === "string" ? op.operationId : undefined;
      if (declared === undefined)
        problems.push({ code: "missing-operation-id", pointer });
      else if ((counts.get(declared) ?? 0) > 1)
        problems.push({ code: "duplicate-operation-id", pointer });
      const unique = declared !== undefined && counts.get(declared) === 1;

      const pathItem = paths[path] as Json;
      const paramMap = new Map<string, ParameterInfo>();
      for (const list of [pathItem.parameters, op.parameters]) {
        if (!Array.isArray(list)) continue;
        for (const raw of list as unknown[]) {
          const p = resolve(doc, raw, `${pointer}/parameters`, problems);
          if (!isObject(p)) continue;
          const info: ParameterInfo = {
            name: String(p.name),
            in: String(p.in),
            required: p.required === true,
          };
          paramMap.set(`${info.in}\0${info.name}`, info);
        }
      }
      const parameters = [...paramMap.values()];

      const responses: Record<string, string> = {};
      const responseMap = isObject(op.responses) ? op.responses : {};
      for (const [code, response] of Object.entries(responseMap)) {
        const resolved = resolve(
          doc,
          response,
          `${pointer}/responses/${code}`,
          problems,
        );
        responses[code] = isObject(resolved)
          ? jsonSchema(
              doc,
              resolved.content,
              `${pointer}/responses/${code}`,
              problems,
            )
          : "";
      }

      const body = resolve(
        doc,
        op.requestBody,
        `${pointer}/requestBody`,
        problems,
      );
      return {
        id: unique ? declared : `${method} ${path}`,
        method,
        path,
        pointer,
        parameters,
        ...(isObject(body)
          ? {
              requestBody: {
                required: body.required === true,
                schema: jsonSchema(
                  doc,
                  body.content,
                  `${pointer}/requestBody`,
                  problems,
                ),
              },
            }
          : {}),
        responses,
        security: securityNames(op.security ?? doc.security),
        securityRequirements: securityRequirementsOf(
          op.security ?? doc.security,
        ),
      };
    },
  );
  return { operations, problems };
}
