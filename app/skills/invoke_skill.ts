import { readFileSync } from "node:fs";
import { logWithPrefix } from "../helpers/log_with_prefix";
import { parseSkillFrontMatter } from "./parse_skill_front_matter";
import type { Skill, SkillPrefix } from "../types";

export function invokeSkill(skills: Skill[], name: string, promptRest: string): string | null {
  const skill = skills.find((item) => item.name === name);
  if (!skill) return null;

  const prefix: SkillPrefix = `skills.${name}`;
  try {
    const content = readFileSync(skill.path, "utf8");
    const parsed = parseSkillFrontMatter(content);
    if (!parsed) return null;
    const skillBody = parsed.skillBody.trim();
    if (!skillBody) return null;
    return withArgs(skillBody, promptRest);
  } catch (err) {
    logWithPrefix(prefix, err);
    return null;
  }
}

function withArgs(skillBody: string, promptRest: string): string {
  if (skillBody.includes("$ARGUMENTS")) return skillBody.replaceAll("$ARGUMENTS", promptRest);
  return promptRest ? `${skillBody}\n\n${promptRest}` : skillBody;
}
