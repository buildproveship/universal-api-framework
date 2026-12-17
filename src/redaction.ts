const REDACTED = "[REDACTED]";
const SENSITIVE_KEY =
  /^(authorization|proxy-authorization|cookie|set-cookie)$|password|secret|token|api[-_]?key/i;

// Provider key prefixes, bearer values, JWTs, cloud access keys, private key blocks and recognizable credentials (length alone is not evidence).
const SECRET_LIKE =
  /sk_(?:live|test)_|\b(?:sk-|gh[pousr]_|github_pat_|npm_|xox[baprs]-|rrdev_)[\w-]{12,}|\b(?:bearer|basic)\s+\S+|\b(?:authorization|x-api-key|(?:(?:access|refresh|id)[_-]?)?token|api[-_]?key|password|secret)\s*[:=]\s*\S+|eyJ[\w-]+\.|(?:AKIA|ASIA)[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----/i;

export const looksSecret = (text: string): boolean => SECRET_LIKE.test(text);

export const sensitiveKey = (key: string): boolean => SENSITIVE_KEY.test(key);

/** Build a redactor that hides sensitive keys and any literal secret value, without mutating input. */
export function createRedactor(
  secretValues: readonly string[],
): (value: unknown) => unknown {
  const literals = secretValues
    .filter((s) => s !== "")
    .sort((a, b) => b.length - a.length);

  function walk(value: unknown): unknown {
    if (typeof value === "string" && looksSecret(value)) return REDACTED;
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
          sensitiveKey(key) ? REDACTED : walk(child),
        ]),
      );
    }
    return value;
  }

  return walk;
}
