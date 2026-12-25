export type LspPositionParams = {
  readonly filePath: string;
  readonly line: number;
  readonly character: number;
};

export type LspService = {
  goToDefinition(params: LspPositionParams): Promise<string>;
  findReferences(params: LspPositionParams): Promise<string>;
};
