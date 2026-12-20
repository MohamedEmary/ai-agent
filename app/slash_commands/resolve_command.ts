import { readSkillBody } from "@/skills/read_skill_body";
import type { CommandResolver, Skill } from "@/types";

export function createCommandResolver(
  skills: readonly Skill[]
): CommandResolver {
  return (name) => readSkillBody(skills, name);
}
