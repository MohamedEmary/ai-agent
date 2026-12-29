import { findSkill } from "@/skills/find_skill";
import { readSkillBody } from "@/skills/read_skill_body";
import type { Skill } from "@/skills/types";
import type { CommandResolver } from "@/slash_commands/types";

/** Creates a `CommandResolver` backed by non-forked entries in `skills`. */
export function createCommandResolver(
  skills: readonly Skill[]
): CommandResolver {
  return (name) => {
    const skill = findSkill(skills, name);
    // Forked skills are not expanded as slash commands.
    if (!skill || skill.context === "fork") return null;
    return readSkillBody(skill);
  };
}
