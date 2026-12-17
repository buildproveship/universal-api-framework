const REDACTED = "[REDACTED]";
const SENSITIVE_KEY =
  /^(authorization|proxy-authorization|cookie|set-cookie)$|password|secret|token|api[-_]?key/i;

// Assignments and key blocks can span whitespace. Withhold those fields as a unit.
const SENSITIVE_CONTEXT =
  /\b(?:authorization|x-api-key|(?:(?:access|refresh|id)[_-]?)?token|api[-_]?key|password|secret)["']?\s*[:=]\s*\S+|-----BEGIN [A-Z ]*PRIVATE KEY-----/i;
// Length alone cannot distinguish an opaque credential from a correlation ID.
const SECRET_LIKE =
  /sk_(?:live|test)_\S*|\b(?:sk-|gh[pousr]_|github_pat_|npm_|xox[baprs]-|rrdev_)[\w-]{12,}|\b(?:bearer|basic)\s+\S+|eyJ[\w-]+\.\S*|(?:AKIA|ASIA)[0-9A-Z]{16}/i;
const CREDENTIALS = new RegExp(SECRET_LIKE.source, "gi");

export const looksSecret = (text: string): boolean =>
  SENSITIVE_CONTEXT.test(text) || SECRET_LIKE.test(text);

export const sensitiveKey = (key: string): boolean => SENSITIVE_KEY.test(key);

/** Build a redactor that hides sensitive keys and any literal secret value, without mutating input. */
export function createRedactor(
  secretValues: readonly string[],
): (value: unknown) => unknown {
  const literals = secretValues
    .filter((s) => s !== "")
    .sort((a, b) => b.length - a.length);

  function walk(value: unknown): unknown {
    if (typeof value === "string" && SENSITIVE_CONTEXT.test(value))
      return REDACTED;
    if (typeof value === "string")
      return literals.reduce(
        (text, secret) => text.split(secret).join(REDACTED),
        value.replace(CREDENTIALS, REDACTED),
      );
    if (Array.isArray(value)) return value.map(walk);
    if (value !== null && typeof value === "object") {
      return Object.fromEntries(
        Object.entries(value).map(([key, child]) => [
          key,
          sensitiveKey(key) ? REDACTED : walk(child),
        ]),
      );
    }
    return value;
  }

  return walk;
}
