import { writeFileSync } from "node:fs";
import { resolveInsideWorkspace } from "../../helpers/resolve_inside_workspace";
import { throwWithPrefix } from "../../helpers/throw_with_prefix";

export function writeFile(args: unknown): string {
  const { file_path: filePath, content } = (args ?? {}) as {
    file_path?: unknown;
    content?: unknown;
  };

  if (typeof filePath !== "string" || typeof content !== "string") {
    throwWithPrefix(
      "tools.write_file",
      "expected { file_path: string, content: string }"
    );
  }

  try {
    const target = resolveInsideWorkspace(filePath);
    writeFileSync(target, content, "utf8");
  } catch (err) {
    throwWithPrefix("tools.write_file", err);
  }

  return `Wrote ${content.length} characters to ${filePath}`;
}
