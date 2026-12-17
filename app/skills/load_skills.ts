import { readFileSync } from "node:fs";
import { basename, dirname } from "node:path";
import { logWithPrefix } from "@/helpers/log_with_prefix";
import { parseSkillFrontMatter } from "@/skills/parse_skill_front_matter";
import type { Skill, SkillPrefix } from "@/types";

export function loadSkills(): Skill[] {
  const pattern = new Bun.Glob(".claude/skills/*/SKILL.md");
  const skills: Skill[] = [];
  try {
    // iterable of paths to SKILL.md files
    for (const path of pattern.scanSync({ dot: true, followSymlinks: true })) {
      try {
        skills.push(loadSkill(path));
      } catch (err) {
        // Failing to load a skill shouldn't prevent loading other skills
        const prefix: SkillPrefix = `skills.${basename(dirname(path))}`;
        logWithPrefix(prefix, err);
      }
    }
  } catch (err) {
    // Failing to load skills shouldn't prevent the agent from running
    logWithPrefix("skills", err);
  }
  return skills;
}

function loadSkill(path: string): Skill {
  const content = readFileSync(path, "utf8");
  const parsed = parseSkillFrontMatter(content);
  if (!parsed) {
    throw new Error("no front-matter");
  }

  const { name, description } = (parsed.frontMatter ?? {}) as Partial<Skill>;
  if (
    typeof name !== "string" ||
    !name.trim() ||
    typeof description !== "string" ||
    !description.trim()
  ) {
    throw new Error("needs a name and a description");
  }

  return { name, description, path };
}
