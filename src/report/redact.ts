// Allowlist redaction applied before anything is persisted or shown (RRDAPI-4). Headers and body fields keep their
// values only when explicitly allowed; query values and URL credentials are always removed; a body is withheld
// whole, and the report says so, when it is not plain JSON or an allowed value still looks like a secret.
const REDACTED = "[redacted]";
const SAFE_HEADERS = new Set([
  "accept",
  "cache-control",
  "content-length",
  "content-type",
  "date",
  "etag",
  "x-request-id",
]);
// Provider key prefixes, bearer values, JWTs, cloud access keys, private key blocks and long opaque tokens.
const SECRET_LIKE =
  /sk_(?:live|test)_|bearer\s+\S+|eyJ[\w-]{10,}\.|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----|[\w-]{32,}/i;

export type RedactedBody =
  | { readonly status: "redacted"; readonly body: Record<string, unknown> }
  | { readonly status: "withheld"; readonly reason: string };

export const looksSecret = (text: string): boolean => SECRET_LIKE.test(text);

export function redactHeaders(
  headers: Readonly<Record<string, string>>,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(headers).map(([name, value]) => {
      const key = name.toLowerCase();
      return [key, SAFE_HEADERS.has(key) ? value : REDACTED];
    }),
  );
}

export function redactUrl(raw: string): string {
  const url = new URL(raw);
  url.username = "";
  url.password = "";
  url.hash = "";
  for (const key of new Set(url.searchParams.keys())) {
    url.searchParams.set(key, REDACTED);
  }
  return url.toString();
}

export function redactBody(
  text: string,
  allowedFields: readonly string[],
): RedactedBody {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { status: "withheld", reason: "body is not JSON" };
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { status: "withheld", reason: "body is not a JSON object" };
  }
  const body: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(parsed)) {
    if (!allowedFields.includes(key)) {
      body[key] = REDACTED;
      continue;
    }
    if (value !== null && typeof value === "object") {
      return {
        status: "withheld",
        reason: "allowlisted field is not a simple value",
      };
    }
    if (typeof value === "string" && looksSecret(value)) {
      return { status: "withheld", reason: "contains secret-like content" };
    }
    body[key] = value;
  }
  return { status: "redacted", body };
}
