import type { LSPClient } from "@/lsp_client";
import type { LspService } from "@/lsp/types";

/** Creates an `LspService` backed by the supplied `LSPClient` transport. */
export function createLspService(_client: LSPClient): LspService {
  return {
    goToDefinition() {
      return Promise.resolve("LSP is not implemented yet");
    }
  };
}
