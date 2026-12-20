import { readFileSync } from "node:fs";
import { basename, dirname } from "node:path";
import { logWithPrefix } from "@/helpers/log_with_prefix";
import { parseSkillFrontMatter } from "@/skills/parse_skill_front_matter";
import type { Skill, SkillPrefix } from "@/types";

export function readSkillBody(
  skills: readonly Skill[],
  name: string
): string | null {
  const skill = skills.find((item) => item.name === name);
  if (!skill) return null;

  const prefix: SkillPrefix = `skills.${basename(dirname(skill.path))}`;
  try {
    const content = readFileSync(skill.path, "utf8");
    const parsed = parseSkillFrontMatter(content);
    if (!parsed) {
      logWithPrefix(prefix, "no front-matter");
      return null;
    }

    const body = parsed.skillBody.trim();
    if (!body) {
      logWithPrefix(prefix, "empty body");
      return null;
    }

    const dir = dirname(skill.path);
    return `Skill: ${skill.name} (located at ${dir})\nPaths in the instructions below are relative to that folder.\n\n${body}`;
  } catch (err) {
    logWithPrefix(prefix, err);
    return null;
  }
}
