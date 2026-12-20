// Object with required string keys from K and optional string keys from O.
type ParsedStringArgs<
  K extends readonly string[],
  O extends readonly string[]
> = Record<K[number], string> & Partial<Record<O[number], string>>;

/**
 * Validates that `args` is a plain object with string values for all `requiredKeys`
 * and optional string values (omitted when `undefined` or `null`) for `optionalKeys`.
 */
export function parseStringArgs<
  const K extends readonly string[],
  const O extends readonly string[] = readonly []
>(args: unknown, requiredKeys: K, optionalKeys?: O): ParsedStringArgs<K, O> {
  if (typeof args !== "object" || args === null || Array.isArray(args)) {
    throw new Error(expectedShapeMessage(requiredKeys, optionalKeys));
  }

  const record = args as Record<string, unknown>;
  const parsed: Record<string, string> = {};

  for (const key of requiredKeys) {
    const value = record[key];
    if (typeof value !== "string") {
      throw new Error(expectedShapeMessage(requiredKeys, optionalKeys));
    }
    parsed[key] = value;
  }

  for (const key of optionalKeys ?? []) {
    const value = record[key];
    if (value === undefined || value === null) {
      continue;
    }
    if (typeof value !== "string") {
      throw new Error(expectedShapeMessage(requiredKeys, optionalKeys));
    }
    parsed[key] = value;
  }

  return parsed as ParsedStringArgs<K, O>;
}

function expectedShapeMessage(
  requiredKeys: readonly string[],
  optionalKeys: readonly string[] = []
): string {
  const parts = [
    ...requiredKeys.map((k) => `${k}: string`),
    ...optionalKeys.map((k) => `${k}?: string`)
  ];
  if (!parts.length) return "expected {}";
  return `expected { ${parts.join(", ")} }`;
}
