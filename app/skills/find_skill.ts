import type { Skill } from "@/skills/types";

export function findSkill(
  skills: readonly Skill[],
  name: string
): Skill | null {
  return skills.find((item) => item.name === name) ?? null;
}
