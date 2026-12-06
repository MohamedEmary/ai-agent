import { readFileSync } from "node:fs";
import { resolveInsideWorkspace } from "../../helpers/resolve_inside_workspace";
import { throwWithPrefix } from "../../helpers/throw_with_prefix";

export function readFile(args: unknown): string {
  const filePath = (args as { path?: unknown } | null)?.path;
  if (typeof filePath !== "string") {
    throwWithPrefix("tools.read_file", "expected { path: string }");
  }

  const target = resolveInsideWorkspace(filePath);

  try {
    const data = readFileSync(target, "utf8");
    return data;
  } catch (err) {
    throwWithPrefix("tools.read_file", err);
  }
}
