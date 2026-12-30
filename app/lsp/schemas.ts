import { z } from "zod";

/** Non-negative integer schema shared by LSP positions, versions, and cursors. */
export const NON_NEGATIVE_INT = z.int().nonnegative();

/** LSP range start schema using zero-based line and UTF-16 character offsets. */
export const LSP_RANGE_SCHEMA = z.object({
  start: z.object({
    line: NON_NEGATIVE_INT,
    character: NON_NEGATIVE_INT
  })
});
