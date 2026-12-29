import type { z } from "zod";

import { formatZodError } from "@/helpers/format_zod_error";

/** Validates an LSP server payload against `schema`, throwing a labeled error on mismatch. */
export function parseLspResponse<S extends z.ZodType>(
  value: unknown,
  schema: S,
  label: string
): z.infer<S> {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw new Error(
      `unexpected LSP ${label} response: ${formatZodError(parsed.error)}`
    );
  }
  return parsed.data;
}
