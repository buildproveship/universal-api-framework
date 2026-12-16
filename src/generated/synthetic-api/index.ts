import createClient, { type ClientOptions } from "openapi-fetch";
import type { paths } from "./paths.js";
export type { paths, components, operations } from "./paths.js";
export function createApi(options: ClientOptions) {
  return createClient<paths>(options);
}
