import type { ToolCall, ToolSpec } from "@/llm/types";

export type RunSubagent = (prompt: string) => Promise<string>;

export type ToolParameters = Record<string, unknown>;

/** Cohesive tool plugin combining model schema metadata and execution logic. */
export type Tool = {
  name: string;
  description: string;
  parameters: ToolParameters;
  strict?: boolean;
  // The execution function for the tool.
  execute: (args: unknown) => string | Promise<string>;
};

/** Encapsulates tool definitions and safe, error-prefixed call dispatch. */
export type ToolRegistry = {
  definitions: readonly ToolSpec[];
  // The wrapper around `Tool.execute`
  execute: (toolCall: ToolCall) => Promise<string>;
};
