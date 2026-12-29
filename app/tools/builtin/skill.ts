import { z } from "zod";

import { substituteArgs } from "@/helpers/substitute_args";
import { findSkill } from "@/skills/find_skill";
import { readSkillBody } from "@/skills/read_skill_body";
import type { Skill } from "@/skills/types";
import { defineTool } from "@/tools/define_tool";
import type { RunSubagent, Tool } from "@/tools/types";

const ARGS_SCHEMA = z.object({
  name: z
    .string()
    .trim()
    .min(1, "must be non-empty")
    .describe("The name of the skill to use"),
  args: z.string().nullish().describe("Optional arguments for the skill")
});

/** Creates the `Skill` tool that loads a skill body and runs `context: "fork"` skills via `runSubagent`. */
export function createSkillTool(
  skills: readonly Skill[],
  runSubagent: RunSubagent
): Tool {
  const frozenSkills = Object.freeze([...skills]);
  return defineTool({
    name: "Skill",
    description: "Load a skill's instructions into the conversation",
    // `args` is optional; registry defaults `strict` to true, which rejects optional properties.
    strict: false,
    schema: ARGS_SCHEMA,
    async execute({ name: skillName, args }) {
      const skillArgs = args ?? "";

      const skill = findSkill(frozenSkills, skillName);
      if (!skill) {
        throw new Error(`unknown skill "${skillName}"`);
      }

      const body = readSkillBody(skill);
      if (body === null) {
        throw new Error(`could not load skill "${skillName}"`);
      }

      const prompt = substituteArgs(body, skillArgs);
      if (skill.context !== "fork") {
        return prompt;
      }

      const answer = await runSubagent(prompt);
      if (!answer.trim()) {
        return `Skill ${skill.name} ran in a separate context and returned no output.`;
      }
      return `Skill ${skill.name} ran in a separate context and returned: ${answer}`;
    }
  });
}
