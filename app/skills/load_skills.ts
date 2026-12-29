import { readFileSync } from "node:fs";
import { basename, dirname } from "node:path";

import { isRecord } from "@/helpers/is_record";
import { logWithPrefix } from "@/helpers/log_with_prefix";
import { parseSkillFrontMatter } from "@/skills/parse_skill_front_matter";
import type { Skill } from "@/skills/types";
import type { SkillPrefix } from "@/types";

/** Scans `.claude/skills` for `SKILL.md` files and returns valid skills, logging and skipping broken entries. */
export function loadSkills(): Skill[] {
  const pattern = new Bun.Glob(".claude/skills/*/SKILL.md");
  const skills: Skill[] = [];
  try {
    // iterable of paths to SKILL.md files
    for (const skillFilePath of pattern.scanSync({
      dot: true,
      followSymlinks: true
    })) {
      try {
        skills.push(loadSkill(skillFilePath));
      } catch (err) {
        // Failing to load a skill shouldn't prevent loading other skills
        const prefix: SkillPrefix = `skills.${basename(dirname(skillFilePath))}`;
        logWithPrefix(prefix, err);
      }
    }
  } catch (err) {
    // Failing to load skills shouldn't prevent the agent from running
    logWithPrefix("skills", err);
  }
  return skills;
}

function loadSkill(skillFilePath: string): Skill {
  const content = readFileSync(skillFilePath, "utf8");
  const parsed = parseSkillFrontMatter(content);
  if (!parsed) {
    throw new Error("no front-matter");
  }

  if (!isRecord(parsed.frontMatter)) {
    throw new Error("needs a name and a description");
  }

  const { name, description, context } = parsed.frontMatter;
  if (
    typeof name !== "string" ||
    !name.trim() ||
    typeof description !== "string" ||
    !description.trim()
  ) {
    throw new Error("needs a name and a description");
  }

  const skill: Skill = { name, description, path: skillFilePath };
  if (context === "fork") {
    skill.context = context;
  }

  return skill;
}
