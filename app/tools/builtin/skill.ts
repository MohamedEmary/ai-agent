import { substituteArgs } from "@/helpers/substitute_args";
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
  execute(args, ctx) {
    const { name, args: skillArgs = "" } = parseStringArgs(
      args,
      REQUIRED_ARGS,
      OPTIONAL_ARGS
    );
    const skillName = name.trim();
    if (!skillName) {
      throw new Error("skill name must be non-empty");
    }

    const body = readSkillBody(ctx.skills, skillName);
    if (body === null) {
      throw new Error(`could not load skill "${skillName}"`);
    }

    return substituteArgs(body, skillArgs);
  }
};
