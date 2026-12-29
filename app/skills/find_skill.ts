import type { Skill } from "@/skills/types";

/** Returns the first skill matching `name`, or `null` when not found. */
export function findSkill(
  skills: readonly Skill[],
  name: string
): Skill | null {
  return skills.find((item) => item.name === name) ?? null;
}
