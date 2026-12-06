import type OpenAI from "openai";

export type Skill = {
  name: string;
  description: string;
  path: string;
};

export const ToolName = {
  ReadFile: "read_file",
  WriteFile: "write_file",
  Bash: "bash"
} as const;

export type ToolName = (typeof ToolName)[keyof typeof ToolName];

export type ToolPrefix = `tools.${ToolName}`;
export type SkillPrefix = `skills.${string}`;
export type ThrowPrefix = ToolPrefix | SkillPrefix;
export type LogPrefix = ThrowPrefix | "skills";

export type ToolHandler = (args: unknown) => string;

export type ToolDefinition = OpenAI.ChatCompletionFunctionTool & {
  function: { name: ToolName };
};
