import { createLspService } from "@/lsp/create_lsp_service";
import { LSPClient } from "@/lsp/lsp_client";
import type { LspService } from "@/lsp/types";

export async function connectLsp(
  workspaceRoot: string
): Promise<LspService | undefined> {
  const lspClient = await LSPClient.fromEnvironment();
  if (!lspClient) return undefined;
  console.error("LSP client connected"); // TODO: handle that later
  return createLspService(lspClient, workspaceRoot);
}
