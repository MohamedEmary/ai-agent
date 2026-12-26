import { resolve, sep } from "node:path";

/** Resolves `filePath` inside `workspaceRoot`, throwing if it escapes the root. */
export function resolveInsideWorkspace(
  workspaceRoot: string,
  filePath: string
): string {
  const root = resolve(workspaceRoot);
  const absolutePath = resolve(root, filePath);
  // A root such as "/" or "C:\" already ends with `sep`.
  const rootPrefix = root.endsWith(sep) ? root : root + sep;
  // Reject everything outside the workspace root, except the root itself.
  if (absolutePath !== root && !absolutePath.startsWith(rootPrefix)) {
    throw new Error(`path escapes workspace: ${filePath}`);
  }
  return absolutePath;
}
