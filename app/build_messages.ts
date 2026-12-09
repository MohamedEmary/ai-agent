import type OpenAI from "openai";
import { parseSlashCommand } from "./slash_commands/parse_slash_command";
import { runSlashCommand } from "./slash_commands/run_slash_command";
import { buildSkillsPrompt } from "./skills/build_skills_prompt";
import type { Skill } from "./types";

export function buildMessages(
  prompt: string,
  skills: Skill[]
): OpenAI.ChatCompletionMessageParam[] {
  const messages: OpenAI.ChatCompletionMessageParam[] = [];
  const skillsPrompt = buildSkillsPrompt(skills);
  if (skillsPrompt) {
    messages.push({ role: "system", content: skillsPrompt });
  }

  messages.push({ role: "user", content: resolvePrompt(prompt, skills) });

  return messages;
}

function resolvePrompt(prompt: string, skills: Skill[]): string {
  if (!prompt.startsWith("/")) return prompt;

  const parsedObj = parseSlashCommand(prompt);
  if (!parsedObj) return prompt; // parser rejected the command shape. Send it to the model as-is

  const slashCommandOutput = runSlashCommand(
    skills,
    parsedObj.name,
    parsedObj.prompt
  );
  if (!slashCommandOutput) return prompt; // no resolver matched. Send it to the model as-is

  return slashCommandOutput;
}
