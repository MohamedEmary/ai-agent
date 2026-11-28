import type { ChatCompletionFunctionTool } from "openai/resources/chat/completions";

export enum ToolName {
  ReadFile = "read_file",
}

export type ToolDefinition = Omit<ChatCompletionFunctionTool, "function"> & {
  function: Omit<ChatCompletionFunctionTool["function"], "name"> & {
    name: ToolName;
  };
};
