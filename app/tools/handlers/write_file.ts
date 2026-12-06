import { writeFileSync } from "node:fs";
import { errorMessage } from "../../helpers/error_message";
import { resolveInsideWorkspace } from "../../helpers/resolve_inside_workspace";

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
    throw new Error(`write_file: ${errorMessage(err)}`);
  }

  return `Wrote ${content.length} characters to ${filePath}`;
}
