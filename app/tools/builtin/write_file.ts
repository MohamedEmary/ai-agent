import { writeFileSync } from "node:fs";

import { resolveInsideWorkspace } from "@/helpers/resolve_inside_workspace";
import type { LspService } from "@/lsp/types";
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

/** Creates the `write_file` tool scoped to `workspaceRoot`, syncing saved files to `lsp` when provided. */
export function createWriteFileTool(
  workspaceRoot: string,
  lsp?: LspService
): Tool {
  const description = lsp
    ? "Write content to a file. Use this tool for edits so changes stay synced with the LSP server. New LSP diagnostics may arrive in later tool results inside <new-diagnostics> tags; use them to fix errors."
    : "Write content to a file";
  return {
    name: "write_file",
    description,
    parameters: PARAMETERS,
    async execute(args) {
      const { file_path: filePath, content } = parseArgs(args, PARAMETERS);
      const absolutePath = resolveInsideWorkspace(workspaceRoot, filePath);
      writeFileSync(absolutePath, content, "utf8");
      if (lsp) await lsp.syncDocument(absolutePath, content);
      return `Wrote ${content.length} characters to ${filePath}`;
    }
  };
}
