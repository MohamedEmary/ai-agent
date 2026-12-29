import { readFileSync } from "node:fs";
import { basename, dirname } from "node:path";

import { logWithPrefix } from "@/helpers/log_with_prefix";
import { parseSkillFrontMatter } from "@/skills/parse_skill_front_matter";
import type { Skill } from "@/skills/types";
import type { SkillPrefix } from "@/types";

/** Reads `skill.path` and returns its formatted body, or logs and returns `null` on read or format errors. */
export function readSkillBody(skill: Skill): string | null {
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

    const skillFolderPath = dirname(skill.path);
    return `Skill: ${skill.name} (located at ${skillFolderPath})\nPaths in the instructions below are relative to that folder.\n\n${body}`;
  } catch (err) {
    logWithPrefix(prefix, err);
    return null;
  }
}
