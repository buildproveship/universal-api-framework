const REDACTED = "[REDACTED]";
const SENSITIVE_KEY =
  /^(authorization|proxy-authorization|cookie|set-cookie)$|password|secret|token|api[-_]?key/i;

/** Build a redactor that hides sensitive keys and any literal secret value, without mutating input. */
export function createRedactor(
  secretValues: readonly string[],
): (value: unknown) => unknown {
  const literals = secretValues.filter((s) => s !== "");

  function walk(value: unknown): unknown {
    if (typeof value === "string")
      return literals.reduce(
        (text, secret) => text.split(secret).join(REDACTED),
        value,
      );
    if (Array.isArray(value)) return value.map(walk);
    if (value !== null && typeof value === "object") {
      return Object.fromEntries(
        Object.entries(value).map(([key, child]) => [
          key,
          SENSITIVE_KEY.test(key) ? REDACTED : walk(child),
        ]),
      );
    }
    return value;
  }

  return walk;
}
