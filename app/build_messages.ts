import type { Message } from "@/llm/types";
import { buildSkillsPrompt } from "@/skills/build_skills_prompt";
import type { Skill } from "@/skills/types";
import { expandCommandLine } from "@/slash_commands/expand_command_line";
import type { CommandResolver } from "@/slash_commands/types";

/** Builds initial system and user messages from `prompt`, loaded `skills`, and slash-command expansion. */
export function buildMessages(
  prompt: string,
  skills: readonly Skill[],
  resolveCommand: CommandResolver
): Message[] {
  const messages: Message[] = [];
  const skillsPrompt = buildSkillsPrompt(skills);
  if (skillsPrompt) {
    messages.push({ role: "system", content: skillsPrompt });
  }

  const contents = expandCommandLine(prompt, resolveCommand) ?? [prompt];
  for (const content of contents) {
    messages.push({ role: "user", content });
  }

  return messages;
}
