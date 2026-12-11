import type OpenAI from "openai";

/** Runtime context injected into each tool execution. */
export type ToolContext = {
  readonly workspaceRoot: string;
};

export type ToolParameters = Record<string, unknown>;

/** Cohesive tool plugin combining model schema metadata and execution logic. */
export type Tool = {
  name: string;
  description: string;
  parameters: ToolParameters;
  strict?: boolean;
  execute: (args: unknown, ctx: ToolContext) => string;
};

/** Encapsulates OpenAI tool definitions and safe, error-prefixed call dispatch. */
export type ToolRegistry = {
  definitions: OpenAI.ChatCompletionFunctionTool[];
  execute: (toolCall: OpenAI.ChatCompletionMessageToolCall) => string;
};
