import { readFileSync } from "node:fs";
import { resolveInsideWorkspace } from "../../helpers/resolve_inside_workspace";
import { throwWithPrefix } from "../../helpers/throw_with_prefix";

export function readFile(args: unknown): string {
  const filePath = (args as { file_path?: unknown } | null)?.file_path;
  if (typeof filePath !== "string") {
    throwWithPrefix("tools.read_file", "expected { file_path: string }");
  }

  try {
    const target = resolveInsideWorkspace(filePath);
    return readFileSync(target, "utf8");
  } catch (err) {
    throwWithPrefix("tools.read_file", err);
  }
}
