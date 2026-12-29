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
