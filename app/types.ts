/** Error prefix for failures inside one skill folder. */
export type SkillPrefix = `skills.${string}`;
/** Allowed prefixes for thrown errors. */
export type ThrowPrefix = "tools" | "agent" | "llm" | "lsp";
/** Allowed prefixes for recoverable errors written to stderr. */
export type LogPrefix = SkillPrefix | "skills" | "lsp";
