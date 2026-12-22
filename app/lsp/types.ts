export type GoToDefinitionParams = {
  readonly filePath: string;
  readonly line: number;
  readonly character: number;
};

export type LspService = {
  goToDefinition(params: GoToDefinitionParams): Promise<string>;
};
