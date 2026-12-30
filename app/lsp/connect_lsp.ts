import { createLspService } from "@/lsp/create_lsp_service";
import { connectLspClient } from "@/lsp/lsp_client";
import type { LspService } from "@/lsp/types";

/** Connects to an LSP server at `lspUrl` and returns an `LspService`, or `undefined` when unset. */
export async function connectLsp(
  workspaceRoot: string,
  lspUrl?: string
): Promise<LspService | undefined> {
  if (!lspUrl) return undefined;
  const lspClient = await connectLspClient(lspUrl);
  return createLspService(lspClient, workspaceRoot);
}
