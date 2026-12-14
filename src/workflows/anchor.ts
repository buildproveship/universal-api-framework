import { z } from "zod";
import { looksSecret, sensitiveKey } from "../redaction.js";

const fieldLimit = z.literal(128);
const primitive = z.enum(["number", "string", "boolean", "null"]);
const schema = z.strictObject({
  source: z.string().regex(/^[A-Za-z0-9_-]{1,30}$/),
  extras: z.boolean(),
  fields: z.record(
    z.string().regex(/^[A-Za-z][A-Za-z0-9_-]{0,29}$/),
    z.strictObject({
      type: primitive,
      array: z.boolean(),
      optional: z.boolean(),
    }),
  ),
});
type Draft = z.infer<typeof schema>;
function kind(value: unknown) {
  return primitive.safeParse(value === null ? "null" : typeof value).data;
}
function validate(draft: Draft) {
  const parsed = schema.safeParse(draft);
  if (
    !parsed.success ||
    !Object.keys(draft.fields).length ||
    Object.keys(draft.fields).length > fieldLimit.value ||
    Object.keys(draft.fields).some((k) => sensitiveKey(k) || looksSecret(k))
  )
    throw new Error("Unsupported schema");
  return parsed.data;
}
// Deliberately limited to flat fields and homogeneous primitive arrays.
export function inferAnchor(sample: {
  approved: boolean;
  source: string;
  status: number;
  body: Record<string, unknown>;
}) {
  if (
    !sample.approved ||
    !Number.isInteger(sample.status) ||
    sample.status < 200 ||
    sample.status >= 300
  )
    throw new Error("Successful approved sample required");
  const fields = Object.fromEntries(
    Object.entries(sample.body).map(([key, value]) => {
      const array = Array.isArray(value);
      const type = kind(array ? value[0] : value);
      if (
        !type ||
        (array && value.some((item: unknown) => kind(item) !== type))
      )
        throw new Error("Unknown field type");
      return [key, { type, array, optional: false }];
    }),
  );
  return validate({ source: sample.source, fields, extras: false });
}
export function createAnchorHistory(
  checkpoint: unknown = {
    version: 1,
    maxFields: fieldLimit.value,
    versions: [],
  },
) {
  const versions = z
    .strictObject({
      version: z.literal(1),
      maxFields: fieldLimit,
      versions: z.array(schema),
    })
    .parse(checkpoint)
    .versions.map(validate);
  return {
    checkpoint: () => ({
      version: 1,
      maxFields: fieldLimit.value,
      versions: structuredClone(versions),
    }),
    approve(draft: Draft) {
      return versions.push(validate(draft));
    },
    check(version: number, body: Record<string, unknown>) {
      const fixed = versions[version - 1];
      if (!fixed || !Number.isInteger(version))
        throw new Error("Unknown schema version");
      const drift: string[] = [];
      for (const [name, field] of Object.entries(fixed.fields)) {
        if (!Object.hasOwn(body, name)) {
          if (!field.optional) drift.push(name);
          continue;
        }
        const value = body[name];
        if (
          field.array
            ? !Array.isArray(value) ||
              value.some((item: unknown) => kind(item) !== field.type)
            : kind(value) !== field.type
        )
          drift.push(name);
      }
      const unexpected =
        !fixed.extras &&
        Object.keys(body).some((k) => !Object.hasOwn(fixed.fields, k));
      return {
        version,
        source: fixed.source,
        drift,
        unexpected,
        passed: !drift.length && !unexpected,
      };
    },
  };
}
