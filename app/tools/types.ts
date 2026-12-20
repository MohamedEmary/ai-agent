import type { ToolCall, ToolSpec } from "@/llm/types";
import type { Skill } from "@/types";

/** Runtime context injected into each tool execution. */
export type ToolContext = {
  readonly workspaceRoot: string;
  readonly skills: readonly Skill[];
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

/** Encapsulates tool definitions and safe, error-prefixed call dispatch. */
export type ToolRegistry = {
  definitions: readonly ToolSpec[];
  execute: (toolCall: ToolCall) => string;
};
