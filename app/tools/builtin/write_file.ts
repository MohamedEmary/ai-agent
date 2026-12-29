import { writeFileSync } from "node:fs";

import { z } from "zod";

import { resolveInsideWorkspace } from "@/helpers/resolve_inside_workspace";
import type { LspService } from "@/lsp/types";
import { defineTool } from "@/tools/define_tool";
import type { Tool } from "@/tools/types";

const ARGS_SCHEMA = z.object({
  file_path: z.string().describe("The path of the file to write to"),
  content: z.string().describe("The content to write to the file")
});

/** Creates the `write_file` tool scoped to `workspaceRoot`, syncing saved files to `lsp` when provided. */
export function createWriteFileTool(
  workspaceRoot: string,
  lsp?: LspService
): Tool {
  const description = lsp
    ? "Write content to a file. Use this tool for edits so changes stay synced with the LSP server. New LSP diagnostics may arrive in later tool results inside <new-diagnostics> tags; use them to fix errors."
    : "Write content to a file";
  return defineTool({
    name: "write_file",
    description,
    schema: ARGS_SCHEMA,
    async execute({ file_path: filePath, content }) {
      const absolutePath = resolveInsideWorkspace(workspaceRoot, filePath);
      writeFileSync(absolutePath, content, "utf8");
      if (lsp) await lsp.syncDocument(absolutePath, content);
      return `Wrote ${content.length} characters to ${filePath}`;
    }
  });
}
