import type OpenAI from "openai";
import { loadSkillsPrompt } from "./skills/load_skills_prompt";

export function buildMessages(
  prompt: string
): OpenAI.ChatCompletionMessageParam[] {
  const messages: OpenAI.ChatCompletionMessageParam[] = [];

  const skillsPrompt = loadSkillsPrompt();
  if (skillsPrompt) {
    messages.push({ role: "system", content: skillsPrompt });
  }

  messages.push({ role: "user", content: prompt });

  return messages;
}
