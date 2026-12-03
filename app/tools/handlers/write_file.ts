import { writeFileSync } from "node:fs";
import { resolveInsideWorkspace } from "./resolve_inside_workspace.ts";

export function writeFile(args: unknown): string {
  const { file_path: filePath, content } = (args ?? {}) as {
    file_path?: unknown;
    content?: unknown;
  };

  if (typeof filePath !== "string" || typeof content !== "string") {
    throw new Error("write_file: expected { file_path: string, content: string }");
  }

  const target = resolveInsideWorkspace(filePath);

  try {
    writeFileSync(target, content, "utf8");
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`write_file: ${message}`);
  }

  return `Wrote ${content.length} characters to ${filePath}`;
}
