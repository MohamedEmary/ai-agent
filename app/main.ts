import OpenAI from "openai";
import { loadSkillsPrompt } from "./skills/load_skills_prompt";
import { executeToolCall } from "./tools/execute_tool_call";
import { tools } from "./tools/tool_definitions";

async function main() {
  const [, , flag, prompt] = process.argv;

  const apiKey = process.env.OPENROUTER_API_KEY;
  const baseURL =
    process.env.OPENROUTER_BASE_URL || "https://openrouter.ai/api/v1";
  const model = process.env.OPENROUTER_MODEL || "anthropic/claude-haiku-4.5";

  if (!apiKey) {
    throw new Error(
      "OPENROUTER_API_KEY is not set. Set it in .env or your environment."
    );
  }
  if (flag !== "-p" || !prompt) {
    throw new Error("-p flag is required");
  }

  const client = new OpenAI({
    apiKey,
    baseURL
  });

  const messages: OpenAI.ChatCompletionMessageParam[] = [];

  const skillsPrompt = loadSkillsPrompt();
  if (skillsPrompt) {
    messages.push({ role: "system", content: skillsPrompt });
  }

  messages.push({ role: "user", content: prompt });

  while (true) {
    const response = await client.chat.completions.create({
      model,
      messages,
      tools
    });

    messages.push(response.choices[0].message);
    const toolCalls = response.choices[0].message.tool_calls;

    // If no tool calls, print the response content and exit the loop
    if (!toolCalls?.length) {
      console.log(response.choices[0].message.content);
      break;
    }

    for (const toolCall of toolCalls) {
      messages.push({
        role: "tool",
        tool_call_id: toolCall.id,
        content: executeToolCall(toolCall)
      });
    }
  }

  process.exit(0);
}

main();
