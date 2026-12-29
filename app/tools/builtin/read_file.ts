import { readFileSync } from "node:fs";

import { z } from "zod";

import { resolveInsideWorkspace } from "@/helpers/resolve_inside_workspace";
import { defineTool } from "@/tools/define_tool";
import type { Tool } from "@/tools/types";

const ARGS_SCHEMA = z.object({
  file_path: z.string().describe("File path relative to the workspace root")
});

/** Creates the `read_file` tool scoped to paths inside `workspaceRoot`. */
export function createReadFileTool(workspaceRoot: string): Tool {
  return defineTool({
    name: "read_file",
    description: "Read and return the contents of a file",
    schema: ARGS_SCHEMA,
    execute({ file_path: filePath }) {
      const absolutePath = resolveInsideWorkspace(workspaceRoot, filePath);
      return readFileSync(absolutePath, "utf8");
    }
  });
}
