import { createLspService } from "@/lsp/create_lsp_service";
import { LSPClient } from "@/lsp/lsp_client";
import type { LspService } from "@/lsp/types";

export async function connectLsp(
  workspaceRoot: string,
  lspUrl?: string
): Promise<LspService | undefined> {
  if (!lspUrl) return undefined;
  const lspClient = await LSPClient.connect(lspUrl);
  console.error("LSP client connected"); // TODO: handle that later
  return createLspService(lspClient, workspaceRoot);
}
