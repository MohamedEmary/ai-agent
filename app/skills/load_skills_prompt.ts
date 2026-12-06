import { logWithPrefix } from "../helpers/log_with_prefix";
import { loadSkills } from "./load_skills";
import type { Skill } from "../types";

export function loadSkillsPrompt(): string | null {
  let skills: Skill[];
  try {
    skills = loadSkills();
  } catch (err) {
    logWithPrefix("skills", err);
    return null;
  }

  if (!skills.length) return null;

  const bullets = skills.map(
    (skill) => `- ${skill.name} (${skill.path}): ${skill.description}`
  );
  return `You have access to the following skills:\n\n${bullets.join("\n")}`;
}
