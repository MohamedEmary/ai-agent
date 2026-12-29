import { readFileSync } from "node:fs";

import { resolveInsideWorkspace } from "@/helpers/resolve_inside_workspace";
import { parseArgs } from "@/tools/parse_args";
import type { Tool } from "@/tools/types";

const PARAMETERS = {
  type: "object",
  properties: {
    file_path: {
      type: "string",
      description: "File path relative to the workspace root"
    }
  },
  required: ["file_path"],
  additionalProperties: false
} as const;

/** Creates the `read_file` tool scoped to paths inside `workspaceRoot`. */
export function createReadFileTool(workspaceRoot: string): Tool {
  return {
    name: "read_file",
    description: "Read and return the contents of a file",
    parameters: PARAMETERS,
    execute(args) {
      const { file_path: filePath } = parseArgs(args, PARAMETERS);
      const absolutePath = resolveInsideWorkspace(workspaceRoot, filePath);
      return readFileSync(absolutePath, "utf8");
    }
  };
}
