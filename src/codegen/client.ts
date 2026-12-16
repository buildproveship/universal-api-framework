import openapiTS, { astToString } from "openapi-typescript";
import { z } from "zod";

const document = z.looseObject({
  openapi: z.string().regex(/^3\.0\.\d+$/),
  paths: z.record(z.string(), z.unknown()),
});

export async function generateTypes(source: string): Promise<string> {
  const spec = document.parse(JSON.parse(source));
  const pending: unknown[] = [spec];
  while (pending.length) {
    const node = pending.pop();
    if (!node || typeof node !== "object") continue;
    for (const [key, value] of Object.entries(node)) {
      if (
        key === "$ref" &&
        (typeof value !== "string" || !value.startsWith("#/"))
      )
        throw new Error("Only local references are allowed");
      pending.push(value);
    }
  }
  return astToString(await openapiTS(JSON.stringify(spec), { silent: true }));
}

export const clientSource = `import createClient, { type ClientOptions } from "openapi-fetch";
import type { paths } from "./paths.js";
export type { paths, components, operations } from "./paths.js";
export function createApi(options: ClientOptions) {
  return createClient<paths>(options);
}
`;
