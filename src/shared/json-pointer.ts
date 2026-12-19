/** RFC 6901 escape validation pattern: `~` must only precede `0` or `1`. */
export const INVALID_POINTER_ESCAPE = /~(?![01])/;

/** Escape a JSON Pointer reference token (`~` before `/`). */
export function escapePointer(token: string): string {
  return token.replaceAll("~", "~0").replaceAll("/", "~1");
}

/** RFC 6901 reference-token unescaping (`~1` before `~0`). */
export function unescapePointer(token: string): string {
  return token.replaceAll("~1", "/").replaceAll("~0", "~");
}
