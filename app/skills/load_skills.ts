import { readFileSync } from "node:fs";
import { basename, dirname } from "node:path";
import { errorMessage } from "../helpers/error_message";
import { logWithPrefix } from "../helpers/log_with_prefix";
import { throwWithPrefix } from "../helpers/throw_with_prefix";
import { parseSkillFrontMatter, type SkillFile } from "./parse_skill_front_matter";
import type { Skill, SkillPrefix } from "../types";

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
        console.error(errorMessage(err)); // loadSkill error messages already has a prefix
      }
    }
  } catch (err) {
    // Failing to load skills shouldn't prevent the agent from running
    logWithPrefix("skills", err);
  }
  return skills;
}

function loadSkill(path: string): Skill {
  const prefix: SkillPrefix = `skills.${basename(dirname(path))}`;

  let content: string;
  try {
    content = readFileSync(path, "utf8");
  } catch (err) {
    throwWithPrefix(prefix, err);
  }

  let parsed: SkillFile | null;
  try {
    parsed = parseSkillFrontMatter(content);
  } catch (err) {
    throwWithPrefix(prefix, err);
  }
  if (!parsed) {
    throwWithPrefix(prefix, "no front-matter");
  }

  const { name, description } = (parsed.frontMatter ?? {}) as Partial<Skill>;
  if (
    typeof name !== "string" ||
    !name.trim() ||
    typeof description !== "string" ||
    !description.trim()
  ) {
    throwWithPrefix(prefix, "needs a name and a description");
  }

  return { name, description, path };
}
