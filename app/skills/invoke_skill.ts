import { readFileSync } from "node:fs";
import { logWithPrefix } from "../helpers/log_with_prefix";
import { parseFrontMatter } from "./parse_front_matter";
import type { Skill, SkillPrefix } from "../types";

export function invokeSkill(skills: Skill[], name: string): string | null {
  const skill = skills.find((item) => item.name === name);
  if (!skill) return null;

  const prefix: SkillPrefix = `skills.${name}`;
  try {
    const content = readFileSync(skill.path, "utf8");
    const parsed = parseFrontMatter(content);
    if (!parsed) return null;
    return parsed.body.trim() || null;
  } catch (err) {
    logWithPrefix(prefix, err);
    return null;
  }
}
