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

// Group 1: index inside `$ARGUMENTS[n]`. Group 2: index in shorthand `$n`.
// `g` replaces every placeholder in one pass, so user text is not rescanned.
const PLACEHOLDER = /\$ARGUMENTS\[(\d+)\]|\$ARGUMENTS|\$(\d+)/g;

function withArgs(skillBody: string, promptRest: string): string {
  const args = promptRest.trim();

  if (!skillBody.match(PLACEHOLDER)) {
    return args ? `${skillBody}\n\n${args}` : skillBody;
  }

  const promptWords = args ? args.split(/\s+/) : [];
  return skillBody.replace(PLACEHOLDER, (match, matchGroup1: string | undefined, matchGroup2: string | undefined) =>
    match === "$ARGUMENTS" ? args : promptWords[Number(matchGroup1 ?? matchGroup2)] ?? "",
  );
}
