/** HTTP client transport for an external LSP server. */
export type LspClient = {
  /** Maps file extensions (for example `.py`) to LSP language identifiers. */
  readonly extensionToLanguage: Readonly<Record<string, string>>;
  /** Sends an LSP request and returns its response body. */
  request(method: LspRequestMethod, params: unknown): Promise<unknown>;
  /** Sends an LSP notification without expecting a protocol response. */
  notify(method: LspNotificationMethod, params: unknown): Promise<unknown>;
  /** Fetches server notifications after cursor `after`, waiting up to `timeoutMs` milliseconds. */
  notifications(after?: number, timeoutMs?: number): Promise<unknown>;
};

/** Supported LSP request methods. */
export type LspRequestMethod =
  "textDocument/definition" | "textDocument/references";

/** Supported LSP notification methods. */
export type LspNotificationMethod =
  "textDocument/didOpen" | "textDocument/didChange";

/** One-based UTF-16 symbol position within a source file. */
export type LspPositionParams = {
  readonly filePath: string;
  readonly line: number;
  readonly character: number;
};

/** App-owned LSP port for symbol navigation, file syncing, and diagnostics. */
export type LspService = {
  goToDefinition(params: LspPositionParams): Promise<string>;
  findReferences(params: LspPositionParams): Promise<string>;
  /** Called by `write_file` after saving; not exposed to LLM as an `LSP` tool operation. */
  syncDocument(filePath: string, text: string): Promise<void>;
  /** Called by the agent loop before each model request; not exposed to LLM as an `LSP` tool operation. Returns new current diagnostics or null. */
  collectDiagnostics(): Promise<string | null>;
};
