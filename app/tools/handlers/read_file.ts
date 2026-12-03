import { readFileSync } from "node:fs";
import { resolveInsideWorkspace } from "./resolve_inside_workspace.ts";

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
