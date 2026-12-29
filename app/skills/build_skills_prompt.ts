import type { Skill } from "@/skills/types";

const SKILL_TOOL_INSTRUCTION =
  "If a skill matches the user's request, call the Skill tool with its name\nand follow the instructions it returns.";

/** Formats loaded `skills` into the system prompt text, or returns `null` when empty. */
export function buildSkillsPrompt(skills: readonly Skill[]): string | null {
  if (!skills.length) return null;

  const bullets = skills.map(
    (skill) => `- ${skill.name}: ${skill.description}`
  );
  return `You have access to the following skills:\n\n${bullets.join("\n")}\n\n${SKILL_TOOL_INSTRUCTION}`;
}
