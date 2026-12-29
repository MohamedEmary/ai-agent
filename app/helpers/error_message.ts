/** Extracts `err.message` for `Error` values or converts other values with `String`. */
export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
