import { existsSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";

export interface ListFilesOptions {
  readonly allowMissing?: boolean;
}

/** Return sorted file paths relative to `dir`. */
export function listFiles(
  dir: string,
  options: ListFilesOptions = {},
): string[] {
  if (options.allowMissing && !existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(dir, join(entry.parentPath, entry.name)))
    .sort();
}
