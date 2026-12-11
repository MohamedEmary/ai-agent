/** Validates that `args` is a plain object containing string values for all `keys`. */
export function parseStringArgs<const K extends readonly string[]>(
  args: unknown,
  keys: K
): Record<K[number], string> {
  if (typeof args !== "object" || args === null || Array.isArray(args)) {
    throw new Error(expectedShapeMessage(keys));
  }

  const record = args as Record<string, unknown>;
  const parsed = {} as Record<K[number], string>;

  for (const key of keys) {
    const value = record[key];
    if (typeof value !== "string") {
      throw new Error(expectedShapeMessage(keys));
    }
    parsed[key as K[number]] = value;
  }

  return parsed;
}

function expectedShapeMessage(keys: readonly string[]): string {
  if (!keys.length) return "expected {}";
  const shape = keys.map((k) => `${k}: string`).join(", ");
  return `expected { ${shape} }`;
}
