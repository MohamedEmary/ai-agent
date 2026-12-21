export type SkillContext = "fork";

export type Skill = {
  name: string;
  description: string;
  path: string;
  context?: SkillContext;
};

export type CommandToken = { name: string; rest: string };
export type CommandResolver = (name: string) => string | null;

export type ToolPrefix = "tools" | `tools.${string}`;
export type SkillPrefix = `skills.${string}`;
export type ThrowPrefix = ToolPrefix | SkillPrefix;
export type LogPrefix = ThrowPrefix | "skills";
