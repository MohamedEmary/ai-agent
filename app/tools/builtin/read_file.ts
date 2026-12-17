import { readFileSync } from "node:fs";
import { resolveInsideWorkspace } from "@/helpers/resolve_inside_workspace";
import { parseStringArgs } from "@/tools/parse_string_args";
import type { Tool } from "@/tools/types";

const REQUIRED_ARGS = ["file_path"] as const;

export const readFileTool: Tool = {
  name: "read_file",
  description: "Read and return the contents of a file",
  parameters: {
    type: "object",
    properties: {
      file_path: {
        type: "string",
        description: "File path relative to the workspace root"
      }
    },
    required: REQUIRED_ARGS,
    additionalProperties: false
  },
  execute(args, ctx) {
    const { file_path: filePath } = parseStringArgs(args, REQUIRED_ARGS);
    const target = resolveInsideWorkspace(ctx.workspaceRoot, filePath);
    return readFileSync(target, "utf8");
  }
};
