import type { z } from "zod";

/** Formats Zod validation issues as a single-line `path: message` string joined with `; `. */
export function formatZodError(error: z.ZodError): string {
  return error.issues.map(formatIssue).join("; ");
}

function formatIssue(issue: z.core.$ZodIssue): string {
  const path = issue.path.map(String).join(".");
  if (!path) {
    return issue.message;
  }
  return `${path}: ${issue.message}`;
}
