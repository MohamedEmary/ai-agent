import { findSkill } from "@/skills/find_skill";
import { readSkillBody } from "@/skills/read_skill_body";
import type { CommandResolver, Skill } from "@/types";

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
