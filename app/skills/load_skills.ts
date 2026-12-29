import { readFileSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";

import { z } from "zod";

import { formatZodError } from "@/helpers/format_zod_error";
import { logWithPrefix } from "@/helpers/log_with_prefix";
import { parseSkillFrontMatter } from "@/skills/parse_skill_front_matter";
import type { Skill } from "@/skills/types";
import type { SkillPrefix } from "@/types";

const NON_EMPTY_STRING = z
  .string({ error: "must be a non-empty string" })
  .trim()
  .min(1, "must be a non-empty string");

const SKILL_FRONT_MATTER_SCHEMA = z.object(
  {
    name: NON_EMPTY_STRING,
    description: NON_EMPTY_STRING,
    context: z.literal("fork").optional().catch(undefined)
  },
  { error: "front-matter must be a YAML object" }
);

/** Scans `.claude/skills` under `workspaceRoot` for `SKILL.md` files and returns valid skills, logging and skipping broken entries. */
export function loadSkills(workspaceRoot: string): readonly Skill[] {
  const pattern = new Bun.Glob(".claude/skills/*/SKILL.md");
  const skills: Skill[] = [];
  try {
    // iterable of paths to SKILL.md files
    for (const relativeSkillPath of pattern.scanSync({
      cwd: workspaceRoot,
      dot: true,
      followSymlinks: true
    })) {
      const skillFilePath = resolve(workspaceRoot, relativeSkillPath);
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
  return Object.freeze(skills);
}

function loadSkill(skillFilePath: string): Skill {
  const content = readFileSync(skillFilePath, "utf8");
  const parsed = parseSkillFrontMatter(content);
  if (!parsed) {
    throw new Error("no front-matter");
  }

  const result = SKILL_FRONT_MATTER_SCHEMA.safeParse(parsed.frontMatter);
  if (!result.success) throw new Error(formatZodError(result.error));

  const { name, description, context } = result.data;
  const skill: Skill = { name, description, path: skillFilePath };
  if (context === "fork") {
    skill.context = context;
  }

  return skill;
}
