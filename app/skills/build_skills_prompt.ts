import type { Skill } from "../types";

export function buildSkillsPrompt(skills: readonly Skill[]): string | null {
  if (!skills.length) return null;

  const bullets = skills.map(
    (skill) => `- ${skill.name} (${skill.path}): ${skill.description}`
  );
  return `You have access to the following skills:\n\n${bullets.join("\n")}`;
}
