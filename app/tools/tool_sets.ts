import type { LspService } from "@/lsp/types";
import { createBashTool } from "@/tools/builtin/bash";
import { createLspTool } from "@/tools/builtin/lsp";
import { createReadFileTool } from "@/tools/builtin/read_file";
import { createWriteFileTool } from "@/tools/builtin/write_file";
import type { Tool } from "@/tools/types";

/** Builds the built-in tools shared by the main agent and forked subagents, including `LSP` when `lsp` is provided. */
export function createSharedTools({
  workspaceRoot,
  lsp
}: SharedToolDeps): readonly Tool[] {
  const tools: Tool[] = [
    createReadFileTool(workspaceRoot),
    createWriteFileTool(workspaceRoot, lsp),
    createBashTool(workspaceRoot)
  ];
  if (lsp) {
    tools.push(createLspTool(lsp));
  }
  return tools;
}

type SharedToolDeps = {
  readonly workspaceRoot: string;
  readonly lsp?: LspService;
};
