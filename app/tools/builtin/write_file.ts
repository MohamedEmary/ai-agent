import { writeFileSync } from "node:fs";

import { resolveInsideWorkspace } from "@/helpers/resolve_inside_workspace";
import { parseArgs } from "@/tools/parse_args";
import type { Tool } from "@/tools/types";

const PARAMETERS = {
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
  required: ["file_path", "content"],
  additionalProperties: false
} as const;

export function createWriteFileTool(workspaceRoot: string): Tool {
  return {
    name: "write_file",
    description: "Write content to a file",
    parameters: PARAMETERS,
    execute(args) {
      const { file_path: filePath, content } = parseArgs(args, PARAMETERS);
      const target = resolveInsideWorkspace(workspaceRoot, filePath);
      writeFileSync(target, content, "utf8");
      return `Wrote ${content.length} characters to ${filePath}`;
    }
  };
}
