import type { ToolCall, ToolSpec } from "@/llm/types";
import type { Skill } from "@/types";

export type RunSubagent = (prompt: string) => Promise<string>;

/** Runtime context injected into each tool execution. */
export type ToolContext = {
  readonly workspaceRoot: string;
  readonly skills: readonly Skill[];
  readonly runSubagent?: RunSubagent;
};

export type ToolParameters = Record<string, unknown>;

/** Cohesive tool plugin combining model schema metadata and execution logic. */
export type Tool = {
  name: string;
  description: string;
  parameters: ToolParameters;
  strict?: boolean;
  // The execution function for the tool.
  execute: (args: unknown, ctx: ToolContext) => string | Promise<string>;
};

/** Encapsulates tool definitions and safe, error-prefixed call dispatch. */
export type ToolRegistry = {
  definitions: readonly ToolSpec[];
  // The wrapper around `Tool.execute`
  execute: (toolCall: ToolCall) => Promise<string>;
};
