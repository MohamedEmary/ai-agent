/** Error prefix for tool registry and tool execution failures. */
export type ToolPrefix = "tools" | `tools.${string}`;
/** Error prefix for failures inside one skill folder. */
export type SkillPrefix = `skills.${string}`;
/** Allowed prefixes for thrown startup or boundary errors. */
export type ThrowPrefix = ToolPrefix | SkillPrefix;
/** Allowed prefixes for recoverable errors written to stderr. */
export type LogPrefix = ThrowPrefix | "skills" | "lsp";
