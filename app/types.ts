import type OpenAI from "openai";

export const ToolName = {
  ReadFile: "read_file",
  WriteFile: "write_file",
  Bash: "bash"
} as const;

export type ToolName = (typeof ToolName)[keyof typeof ToolName];

export type ToolHandler = (args: unknown) => string;

export type ToolDefinition = OpenAI.ChatCompletionFunctionTool & {
  function: { name: ToolName };
};
