import { readFileSync } from "node:fs";
import { basename, dirname } from "node:path";
import { errorMessage } from "../helpers/error_message";
import { throwWithPrefix } from "../helpers/throw_with_prefix";
import type { Skill, SkillPrefix } from "../types";

const FRONT_MATTER = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;

export function loadSkills(): Skill[] {
  const pattern = new Bun.Glob(".claude/skills/*/SKILL.md");
  const skills: Skill[] = [];
  for (const path of pattern.scanSync({ followSymlinks: true })) {
    try {
      skills.push(loadSkill(path));
    } catch (err) {
      console.error(errorMessage(err));
    }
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

  const match = FRONT_MATTER.exec(content);
  if (!match) {
    throwWithPrefix(prefix, "no front-matter");
  }

  let frontMatter: unknown;
  try {
    frontMatter = Bun.YAML.parse(match[1]);
  } catch (err) {
    throwWithPrefix(prefix, err);
  }

  const { name, description } = (frontMatter ?? {}) as Partial<Skill>;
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
