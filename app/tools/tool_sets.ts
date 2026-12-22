import { resolve } from "node:path";
import { createBashTool } from "@/tools/builtin/bash";
import { createReadFileTool } from "@/tools/builtin/read_file";
import { createWriteFileTool } from "@/tools/builtin/write_file";
import type { Tool } from "@/tools/types";

export function createSharedTools(workspaceRoot: string): readonly Tool[] {
  const root = resolve(workspaceRoot);
  return [
    createReadFileTool(root),
    createWriteFileTool(root),
    createBashTool(root)
  ];
}
