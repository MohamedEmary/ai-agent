import { resolve, sep } from "node:path";

export function resolveInsideWorkspace(filePath: string): string {
  const root = process.cwd();
  const target = resolve(root, filePath);
  if (target !== root && !target.startsWith(root + sep)) {
    throw new Error(`path escapes workspace: ${filePath}`);
  }
  return target;
}
