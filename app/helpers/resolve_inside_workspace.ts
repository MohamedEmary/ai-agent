import { resolve, sep } from "node:path";

/** Resolves `filePath` inside `workspaceRoot`, throwing if it escapes the root. */
export function resolveInsideWorkspace(
  workspaceRoot: string,
  filePath: string
): string {
  const absoluteWorkspaceRoot = resolve(workspaceRoot);
  const absolutePath = resolve(absoluteWorkspaceRoot, filePath);
  // A root such as "/" or "C:\" already ends with `sep`.
  const workspaceRootPrefix = absoluteWorkspaceRoot.endsWith(sep)
    ? absoluteWorkspaceRoot
    : absoluteWorkspaceRoot + sep;
  // Reject everything outside the workspace root, except the root itself.
  if (
    absolutePath !== absoluteWorkspaceRoot &&
    !absolutePath.startsWith(workspaceRootPrefix)
  ) {
    throw new Error(`path escapes workspace: ${filePath}`);
  }
  return absolutePath;
}
