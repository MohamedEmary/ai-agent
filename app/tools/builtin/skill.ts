import { substituteArgs } from "@/helpers/substitute_args";
import { findSkill } from "@/skills/find_skill";
import { readSkillBody } from "@/skills/read_skill_body";
import { parseStringArgs } from "@/tools/parse_string_args";
import type { Tool } from "@/tools/types";

const REQUIRED_ARGS = ["name"] as const;
const OPTIONAL_ARGS = ["args"] as const;

export const skillTool: Tool = {
  name: "Skill",
  description: "Load a skill's instructions into the conversation",
  // `args` is optional; registry defaults `strict` to true, which rejects optional properties.
  strict: false,
  parameters: {
    type: "object",
    properties: {
      name: {
        type: "string",
        description: "The name of the skill to use"
      },
      args: {
        type: "string",
        description: "Optional arguments for the skill"
      }
    },
    required: REQUIRED_ARGS,
    additionalProperties: false
  },
  async execute(args, ctx) {
    const { name, args: skillArgs = "" } = parseStringArgs(
      args,
      REQUIRED_ARGS,
      OPTIONAL_ARGS
    );
    const skillName = name.trim();
    if (!skillName) {
      throw new Error("skill name must be non-empty");
    }

    const skill = findSkill(ctx.skills, skillName);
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

    if (!ctx.runSubagent) {
      throw new Error("subagent runner is not configured");
    }

    const answer = await ctx.runSubagent(prompt);
    if (!answer.trim()) {
      return `Skill ${skill.name} ran in a separate context and returned no output.`;
    }
    return `Skill ${skill.name} ran in a separate context and returned: ${answer}`;
  }
};
