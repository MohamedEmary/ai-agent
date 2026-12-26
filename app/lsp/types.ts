export type LspPositionParams = {
  readonly filePath: string;
  readonly line: number;
  readonly character: number;
};

export type LspService = {
  goToDefinition(params: LspPositionParams): Promise<string>;
  findReferences(params: LspPositionParams): Promise<string>;
  /** Called by `write_file` after saving; not exposed as an `LSP` tool operation. */
  syncDocument(filePath: string, text: string): Promise<void>;
};
