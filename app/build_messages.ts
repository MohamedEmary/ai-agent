import type OpenAI from "openai";
import { substituteArgs } from "./helpers/substitute_args";
import { buildSkillsPrompt } from "./skills/build_skills_prompt";
import { parseSlashCommand } from "./slash_commands/parse_slash_command";
import type { CommandResolver, Skill } from "./types";

export function buildMessages(
  prompt: string,
  skills: readonly Skill[],
  resolveCommand: CommandResolver
): OpenAI.ChatCompletionMessageParam[] {
  const messages: OpenAI.ChatCompletionMessageParam[] = [];
  const skillsPrompt = buildSkillsPrompt(skills);
  if (skillsPrompt) {
    messages.push({ role: "system", content: skillsPrompt });
  }

  messages.push({ role: "user", content: resolvePrompt(prompt, resolveCommand) });

  return messages;
}

function resolvePrompt(prompt: string, resolveCommand: CommandResolver): string {
  if (!prompt.startsWith("/")) return prompt;

  const parsed = parseSlashCommand(prompt);
  if (!parsed) return prompt; // parser rejected the command shape. Send it to the model as-is

  const body = resolveCommand(parsed.name);
  if (body === null) return prompt; // no resolver matched. Send it to the model as-is

  return substituteArgs(body, parsed.prompt);
}
