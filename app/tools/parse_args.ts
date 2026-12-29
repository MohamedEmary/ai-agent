import type { z } from "zod";

import { formatZodError } from "@/helpers/format_zod_error";

/** Validates `args` against a Zod `schema` and throws a single-line error on mismatch. */
export function parseArgs<S extends z.ZodType>(
  args: unknown,
  schema: S
): z.infer<S> {
  const result = schema.safeParse(args);
  if (result.success) return result.data;

  throw new Error(formatZodError(result.error));
}
