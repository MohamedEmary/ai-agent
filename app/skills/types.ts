/** Execution mode for a skill; `"fork"` runs it in a subagent. */
export type SkillContext = "fork";

/** Metadata for one discovered skill loaded from its `SKILL.md` front-matter. */
export type Skill = {
  name: string;
  description: string;
  path: string;
  context?: SkillContext;
};
