import type { z } from "zod";

/** Validates `args` against a Zod `schema` and throws a single-line error on mismatch. */
export function parseArgs<S extends z.ZodType>(
  args: unknown,
  schema: S
): z.infer<S> {
  const result = schema.safeParse(args);
  if (result.success) return result.data;

  const formattedIssues = result.error.issues.map(formatIssue).join("; ");
  throw new Error(formattedIssues);
}

function formatIssue(issue: z.core.$ZodIssue): string {
  const path = issue.path.map(String).join(".");
  if (!path) return issue.message;

  return `${path}: ${issue.message}`;
}
