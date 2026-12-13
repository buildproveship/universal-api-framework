// Pure, bounded preview for inclusive integer ranges in synthetic fixtures.
export function integerBoundaries(schema: {
  readonly type: string;
  readonly minimum: number;
  readonly maximum: number;
}) {
  const { minimum, maximum } = schema;
  if (
    schema.type !== "integer" ||
    !Number.isSafeInteger(minimum) ||
    !Number.isSafeInteger(maximum) ||
    minimum > maximum
  ) {
    throw new RangeError("Expected ordered safe integer limits");
  }
  const values = new Set([minimum - 1, minimum, maximum, maximum + 1]);
  return [...values].filter(Number.isSafeInteger).map((value) => ({
    value,
    expected: value < minimum || value > maximum ? "reject" : "accept",
  }));
}
