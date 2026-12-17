import { writeFileSync } from "node:fs";
import { resolveInsideWorkspace } from "@/helpers/resolve_inside_workspace";
import { parseStringArgs } from "@/tools/parse_string_args";
import type { Tool } from "@/tools/types";

const REQUIRED_ARGS = ["file_path", "content"] as const;

export const writeFileTool: Tool = {
  name: "write_file",
  description: "Write content to a file",
  parameters: {
    type: "object",
    properties: {
      file_path: {
        type: "string",
        description: "The path of the file to write to"
      },
      content: {
        type: "string",
        description: "The content to write to the file"
      }
    },
    required: REQUIRED_ARGS,
    additionalProperties: false
  },
  execute(args, ctx) {
    const { file_path: filePath, content } = parseStringArgs(
      args,
      REQUIRED_ARGS
    );
    const target = resolveInsideWorkspace(ctx.workspaceRoot, filePath);
    writeFileSync(target, content, "utf8");
    return `Wrote ${content.length} characters to ${filePath}`;
  }
};
