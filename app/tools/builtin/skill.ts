import { substituteArgs } from "@/helpers/substitute_args";
import { findSkill } from "@/skills/find_skill";
import { readSkillBody } from "@/skills/read_skill_body";
import type { Skill } from "@/skills/types";
import { parseArgs } from "@/tools/parse_args";
import type { RunSubagent, Tool } from "@/tools/types";

const PARAMETERS = {
  type: "object",
  properties: {
    name: {
      type: "string",
      description: "The name of the skill to use"
    },
    // `args` is optional; registry defaults `strict` to true, which rejects optional properties.
    args: {
      type: "string",
      description: "Optional arguments for the skill"
    }
  },
  required: ["name"],
  additionalProperties: false
} as const;

/** Creates the `Skill` tool that loads a skill body and runs `context: "fork"` skills via `runSubagent`. */
export function createSkillTool(
  skills: readonly Skill[],
  runSubagent: RunSubagent
): Tool {
  const frozenSkills = Object.freeze([...skills]);
  return {
    name: "Skill",
    description: "Load a skill's instructions into the conversation",
    strict: false,
    parameters: PARAMETERS,
    async execute(args) {
      const { name, args: skillArgs = "" } = parseArgs(args, PARAMETERS);
      const skillName = name.trim();
      if (!skillName) {
        throw new Error("skill name must be non-empty");
      }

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
  };
}
