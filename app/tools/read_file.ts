import { readFileSync } from "node:fs";
import { resolve, sep } from "node:path";

export function readFile(args: unknown): string {
  const filePath = (args as { path?: unknown } | null)?.path;
  if (typeof filePath !== "string") {
    throw new Error("read_file: expected { path: string }");
  }

  const target = resolveInsideWorkspace(filePath);

  try {
    const data = readFileSync(target, "utf8");
    return data;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`read_file: ${message}`);
  }
}

function resolveInsideWorkspace(filePath: string): string {
  const root = process.cwd();
  const target = resolve(root, filePath);
  if (target !== root && !target.startsWith(root + sep)) {
    throw new Error(`read_file: path escapes workspace: ${filePath}`);
  }
  return target;
}
