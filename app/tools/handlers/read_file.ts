import { readFileSync } from "node:fs";
import { errorMessage } from "../../helpers/error_message";
import { resolveInsideWorkspace } from "../../helpers/resolve_inside_workspace";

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
    throw new Error(`read_file: ${errorMessage(err)}`);
  }
}
