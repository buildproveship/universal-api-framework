// Exports a customer-owned TypeScript/fetch SDK bundle from one validated, normalized OpenAPI version: generated
// client (locked generator `openapi-typescript`), starter contract tests for the selected reviewed cases,
// config template with placeholders only, README, omissions report and a manifest with a deterministic artifact hash.
// Examples and servers are stripped before generation so no sample value or credential reaches the bundle, and the
// specification itself is never copied in. Nothing here publishes, activates CI or contacts a target.
import { z } from "zod";
import { looksSecret } from "../redaction.js";
import { generateTypes, clientSource } from "../codegen/client.js";
import {
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { createRequire, findPackageJSON } from "node:module";
import { dirname, join, relative } from "node:path";
import canonicalize from "canonicalize";
import { sha256 } from "../versioning/hash.js";

interface CaseRef {
  readonly caseId: string;
  readonly check?: { readonly path: string; readonly status: number };
  readonly revision: number;
}

export interface ExportRequest {
  /** Normalized, already validated OpenAPI 3.0 JSON text. */
  readonly specSource: string;
  readonly specHash: string;
  readonly specVersion: string;
  readonly cases: readonly CaseRef[];
  readonly outDir: string;
}

interface Omission {
  readonly construct: string;
  readonly operationId: string;
}

export interface ExportResult {
  readonly artifactHash: string;
  readonly omissions: readonly Omission[];
}

const GENERATOR = "openapi-typescript";
const require = createRequire(import.meta.url);
const packageMetadata = z.object({ version: z.string().min(1) });
// Consumers install runtime dependencies only. Read the tool pins from the packed manifest.
function toolPins() {
  const file = findPackageJSON(".", import.meta.url);
  if (!file) throw new Error("Package metadata unavailable");
  const pin = z.string().regex(/^\d+\.\d+\.\d+$/);
  return z
    .object({
      devDependencies: z.object({ typescript: pin, "@types/node": pin }),
    })
    .parse(JSON.parse(readFileSync(file, "utf8"))).devDependencies;
}
const generatorVersion = packageMetadata.parse(
  require("openapi-typescript/package.json"),
).version;
// The generator does not model these; they are reported instead of silently dropped.
const OMITTED_CONSTRUCTS = ["callbacks"] as const;
const METHODS = [
  "get",
  "put",
  "post",
  "delete",
  "options",
  "head",
  "patch",
  "trace",
];

type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json =>
  value !== null && typeof value === "object" && !Array.isArray(value);

/** Drops `example`, `examples` and `servers`; a schema property that is itself named `example` is kept. */
function strip(node: unknown, inPropertyMap = false): unknown {
  if (Array.isArray(node)) return node.map((n) => strip(n));
  if (!isObject(node)) return node;
  // Do not silently widen contract types or copy customer-specific literal domains.
  if (
    !inPropertyMap &&
    (Object.hasOwn(node, "enum") || Object.hasOwn(node, "const"))
  )
    throw new Error("Unsupported literal constraint");
  return Object.fromEntries(
    Object.entries(node)
      .filter(
        ([key]) =>
          inPropertyMap ||
          ![
            "example",
            "examples",
            "servers",
            "description",
            "default",
            "externalDocs",
          ].includes(key),
      )
      .map(([key, child]) => [
        key,
        strip(child, !inPropertyMap && key === "properties"),
      ]),
  );
}

function omissionsOf(doc: Json): Omission[] {
  const found: Omission[] = [];
  const paths = isObject(doc.paths) ? doc.paths : {};
  for (const [path, item] of Object.entries(paths)) {
    if (!isObject(item)) continue;
    for (const method of METHODS) {
      const op = item[method];
      if (!isObject(op)) continue;
      const operationId =
        typeof op.operationId === "string"
          ? op.operationId
          : `${method.toUpperCase()} ${path}`;
      for (const construct of OMITTED_CONSTRUCTS) {
        if (op[construct] !== undefined) found.push({ construct, operationId });
      }
    }
  }
  return found.sort((a, b) =>
    (a.operationId + a.construct).localeCompare(b.operationId + b.construct),
  );
}

function listFiles(dir: string): string[] {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => relative(dir, join(e.parentPath, e.name)))
    .sort();
}

function write(outDir: string, file: string, content: string): void {
  const path = join(outDir, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}

function reviewedTest(c: CaseRef) {
  const title = JSON.stringify(`[${c.caseId}] revision ${String(c.revision)}`);
  if (!c.check) return `it.todo(${title});`;
  return `it(${title}, async () => {
 const api=createApi({baseUrl:"http://127.0.0.1",fetch:async request=>{
 assert.equal(request.method,"GET");
 assert.equal(new URL(request.url).pathname,${JSON.stringify(c.check.path)});
 return new Response(null,{status:Number(readFileSync("tests/fixture-"+${JSON.stringify(c.caseId)}+".txt","utf8"))});
 }});
 const {response}=await api.GET(${JSON.stringify(c.check.path)});
 assert.equal(response.status,${String(c.check.status)});
 });`;
}
const contractTests = (cases: readonly CaseRef[]): string =>
  `// Starter contract tests for reviewed cases. Replace each todo with a check that runs through the generated
// client in ../sdk against a target you have approved. These are contract checks, not complete business E2E tests.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import { createApi } from "../sdk/index.js";

describe("Reviewed contract cases", () => {
${cases.map(reviewedTest).join("\n")}
});
`;

const readme = (
  specVersion: string,
): string => `# Customer API SDK (API version ${specVersion})

TypeScript/fetch client generated from your reviewed OpenAPI version, plus starter contract tests. It runs locally or
in your own CI; no BuildProveShip account or hosted runtime is needed.

## Use

1. \`npm install\` (dependency versions are pinned in package.json).
2. \`npm run typecheck\` to confirm the SDK builds on its own.
3. Copy \`.env.example\` to \`.env\` and fill it in on your side. Secrets come only from your environment or CI secret
   store; never commit them.
4. Set each local fixture status in \`tests/fixture-*.txt\` (default 200). The fixture supplies the local response evaluated against the reviewed status. A mismatch fails the test. \`npm test\` runs the starter tests in \`tests/\`.

## Before you run anything against a target

- Allow-list the exact target origin and methods you approve; the SDK does not do this for you.
- Approve each run explicitly. Nothing in this bundle contacts a target on its own.
- Bound request rates and timeouts, and keep production off unless you scope it deliberately.
- Redact credentials and personal data from reports before sharing them.

## Known gaps

Exports reject enum and const constraints before generation to avoid embedding private literals.
See \`omissions.json\` for constructs the generator does not cover. Contract checks are not complete business
end-to-end tests. Generated code is licensed under the openapi-typescript and openapi-fetch licences (MIT);
keep their notices if you redistribute it.
`;

export async function exportSdkBundle(
  request: ExportRequest,
): Promise<ExportResult> {
  if (
    sha256(request.specSource) !== request.specHash ||
    !request.cases.length ||
    !request.cases.every(
      (c) =>
        /^[a-zA-Z0-9_-]{1,64}$/.test(c.caseId) &&
        Number.isSafeInteger(c.revision) &&
        c.revision > 0,
    ) ||
    !/^\d+\.\d+\.\d+$/.test(request.specVersion)
  )
    throw new Error("Invalid export references");
  request = structuredClone(request);
  const doc = JSON.parse(request.specSource) as Json;
  if (!isObject(doc.info) || doc.info.version !== request.specVersion)
    throw new Error("Specification version mismatch");
  const ids = new Set<string>();
  const reviewed = z.strictObject({
    caseId: z.string().refine((id) => !looksSecret(id)),
    revision: z.int(),
    check: z
      .strictObject({
        path: z.string().refine((path) => !looksSecret(path)),
        status: z.int(),
      })
      .optional(),
  });
  for (const c of request.cases) {
    if (ids.has(c.caseId.toLowerCase()) || !reviewed.safeParse(c).success)
      throw new Error("Invalid reviewed case");
    ids.add(c.caseId.toLowerCase());
  }
  for (const { check } of request.cases) {
    if (!check) continue;
    const item = isObject(doc.paths) ? doc.paths[check.path] : undefined;
    const op = isObject(item) ? item.get : undefined;
    if (
      !/^\/[a-zA-Z0-9_-]+$/.test(check.path) ||
      !Number.isInteger(check.status) ||
      check.status < 200 ||
      check.status > 599 ||
      !isObject(op) ||
      (isObject(item) && item.parameters) ||
      op.parameters ||
      op.requestBody ||
      !isObject(op.responses) ||
      !Object.hasOwn(op.responses, String(check.status))
    )
      throw new Error("Unsupported reviewed operation");
  }
  const omissions = omissionsOf(doc);
  const spec = canonicalize(strip(doc)) ?? "";
  const types = await generateTypes(spec);
  mkdirSync(request.outDir, { recursive: true });
  if (
    !lstatSync(request.outDir).isDirectory() ||
    readdirSync(request.outDir).length
  )
    throw new Error("Export requires an empty owned directory");
  for (const c of request.cases)
    if (c.check)
      write(request.outDir, `tests/fixture-${c.caseId}.txt`, "200\n");
  write(request.outDir, "sdk/paths.ts", types);
  write(request.outDir, "sdk/index.ts", clientSource);

  const runtime = {
    "openapi-fetch": packageMetadata.parse(
      require("openapi-fetch/package.json"),
    ).version,
  };
  write(request.outDir, "tests/contract.test.ts", contractTests(request.cases));
  write(request.outDir, "README.md", readme(request.specVersion));
  write(request.outDir, ".env.example", "API_BASE_URL=\nAPI_TOKEN=\n");
  write(
    request.outDir,
    "omissions.json",
    `${JSON.stringify(omissions, null, 2)}\n`,
  );
  write(
    request.outDir,
    "package.json",
    `${JSON.stringify(
      {
        name: "customer-api-sdk",
        version: request.specVersion,
        private: true,
        type: "module",
        scripts: {
          typecheck: "tsc --noEmit",
          test: "tsc --noEmit false --outDir dist && node --test dist/tests/contract.test.js",
        },
        dependencies: runtime,
        devDependencies: toolPins(),
      },
      null,
      2,
    )}\n`,
  );
  write(
    request.outDir,
    "tsconfig.json",
    `${JSON.stringify(
      {
        compilerOptions: {
          target: "ES2022",
          module: "ESNext",
          moduleResolution: "Bundler",
          lib: ["ES2022", "DOM"],
          types: ["node"],
          strict: true,
          noEmit: true,
          skipLibCheck: true,
        },
        include: ["sdk", "tests"],
      },
      null,
      2,
    )}\n`,
  );

  const artifactHash = sha256(
    listFiles(request.outDir)
      .map(
        (file) =>
          `${file}\u0000${sha256(readFileSync(join(request.outDir, file), "utf8"))}\n`,
      )
      .join(""),
  );
  write(
    request.outDir,
    "manifest.json",
    `${JSON.stringify(
      {
        specVersion: request.specVersion,
        specHash: request.specHash,
        cases: request.cases,
        generator: { name: GENERATOR, version: generatorVersion },
        runtime,
        artifactHash,
      },
      null,
      2,
    )}\n`,
  );
  return { artifactHash, omissions };
}
