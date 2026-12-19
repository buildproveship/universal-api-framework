import { z } from "zod";
import { looksSecret } from "../redaction.js";
const id = z
  .string()
  .regex(/^[\w-]{1,64}$/)
  .refine((v) => !looksSecret(v));
const binding = z.strictObject({
  customerId: z.union([id, z.uuid()]),
  projectId: z.union([id, z.uuid()]),
  runId: z.union([id, z.uuid()]),
  scenario: id,
  snapshot: z.string().regex(/^[a-f0-9]{64}$/),
});
type Binding = z.infer<typeof binding>;
const outcome = binding
  .extend({
    version: z.literal(1),
    status: z.enum([
      "passed",
      "failed",
      "blocked",
      "cancelled",
      "error",
      "skipped",
    ]),
  })
  .strip();
type Row = z.infer<typeof outcome>;
const key = (v: Binding) =>
  JSON.stringify([v.customerId, v.projectId, v.runId, v.scenario, v.snapshot]);
// Trusted storage and clock are host-owned. Never persist arbitrary evidence or exception text.
export function createArchive(
  storage: Map<string, string>,
  retentionMs: number,
  now = Date.now,
) {
  z.int().positive().parse(retentionMs);
  const storedEntry = z.strictObject({ expires: z.int(), result: outcome });
  function readValid(k: string, time: number): Row | undefined {
    const value = storage.get(k);
    if (value === undefined) return undefined;
    let stored: unknown;
    try {
      stored = JSON.parse(value);
    } catch {
      storage.delete(k);
      return undefined;
    }
    const row = storedEntry.safeParse(stored);
    if (
      !row.success ||
      row.data.expires <= time ||
      key(row.data.result) !== k
    ) {
      storage.delete(k);
      return undefined;
    }
    return row.data.result;
  }
  function purge() {
    const time = z.int().nonnegative().parse(now());
    for (const k of storage.keys()) readValid(k, time);
    return time;
  }
  return {
    purge,
    upload(expected: Binding, input: unknown) {
      const k = key(binding.parse(expected)),
        parsed = outcome.safeParse(input);
      if (!parsed.success || key(parsed.data) !== k)
        throw new Error("Unmatched result");
      const expires = purge() + retentionMs;
      if (storage.has(k)) throw new Error("Duplicate result");
      storage.set(k, JSON.stringify({ expires, result: parsed.data }));
    },
    read(expected: Binding): Row | undefined {
      const time = z.int().nonnegative().parse(now());
      return readValid(key(binding.parse(expected)), time);
    },
  };
}
