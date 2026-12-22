type BasePropType = {
  string: string;
  integer: number;
};

type StringProp = {
  readonly type: "string";
  readonly enum?: readonly string[];
  readonly minimum?: never; // it can't have this property
};

type IntegerProp = {
  readonly type: "integer";
  readonly minimum?: number;
  readonly enum?: never;
};

type JsonProp = StringProp | IntegerProp;
type PropsMap = Readonly<Record<string, JsonProp>>;
type RequiredKeys<P extends PropsMap> = readonly (keyof P & string)[];

type JsonObjectSchema<
  P extends PropsMap = PropsMap,
  R extends RequiredKeys<P> = RequiredKeys<P>
> = {
  readonly type: "object";
  readonly properties: P;
  readonly required: R;
};

type PropValue<P extends JsonProp> = P extends {
  readonly enum: readonly (infer V)[];
}
  ? V
  : BasePropType[P["type"]];

type ConstraintKey = Exclude<
  JsonProp extends infer U ? keyof U : never,
  "type"
>;

type AllProps<P extends PropsMap> = {
  [K in keyof P]: PropValue<P[K]>;
};

type InferSchema<P extends PropsMap, K extends keyof P> = Pick<AllProps<P>, K> &
  Partial<Omit<AllProps<P>, K>>;

/**
 * Validates that `args` is a plain object matching `schema`.
 * Optional properties that are `undefined` or `null` are omitted.
 */
export function parseArgs<
  const P extends PropsMap,
  const R extends RequiredKeys<P>
>(args: unknown, schema: JsonObjectSchema<P, R>): InferSchema<P, R[number]> {
  if (typeof args !== "object" || args === null || Array.isArray(args)) {
    throw new Error(expectedShapeMessage(schema));
  }

  const record = args as Record<string, unknown>;
  const required = new Set<string>(schema.required);
  const parsed: Record<string, unknown> = {};

  for (const [key, prop] of Object.entries(schema.properties)) {
    const value = record[key];
    if (!required.has(key) && (value === undefined || value === null)) {
      continue;
    }

    if (!isValidProp(value, prop)) {
      throw new Error(expectedShapeMessage(schema));
    }

    parsed[key] = value;
  }

  return parsed as InferSchema<P, R[number]>;
}

const TYPE_CHECKS: Record<JsonProp["type"], (value: unknown) => boolean> = {
  string: (value) => typeof value === "string",
  integer: (value) => typeof value === "number" && Number.isInteger(value)
};

const CONSTRAINT_CHECKS: Record<
  ConstraintKey,
  (value: unknown, prop: JsonProp) => boolean
> = {
  enum: (value, prop) => {
    if (prop.enum === undefined) return true;
    const allowed: readonly unknown[] = prop.enum;
    return allowed.includes(value);
  },
  minimum: (value, prop) => {
    if (prop.minimum === undefined) return true;
    return typeof value === "number" && value >= prop.minimum;
  }
};

const CONSTRAINT_CHECK_LIST = Object.values(CONSTRAINT_CHECKS);

function isValidProp(value: unknown, prop: JsonProp): boolean {
  if (!TYPE_CHECKS[prop.type](value)) return false;
  return CONSTRAINT_CHECK_LIST.every((check) => check(value, prop));
}

function formatPropType(prop: JsonProp): string {
  if (prop.enum !== undefined) {
    return prop.enum.map((value) => JSON.stringify(value)).join(" | ");
  }
  if (prop.minimum !== undefined) {
    return `${prop.type} >= ${prop.minimum}`;
  }
  return prop.type;
}

function expectedShapeMessage(schema: JsonObjectSchema): string {
  const required = new Set(schema.required);
  const parts = Object.entries(schema.properties).map(([key, prop]) => {
    const marker = required.has(key) ? "" : "?";
    return `${key}${marker}: ${formatPropType(prop)}`;
  });
  if (!parts.length) return "expected {}";
  return `expected { ${parts.join(", ")} }`;
}
