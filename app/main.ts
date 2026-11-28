import OpenAI from "openai";
import { tools } from "./tools/tool_definitions.ts";
import { isToolName } from "./tools/tool_handlers.ts";
import { runTool } from "./tools/run_tool.ts";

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

  const messages: OpenAI.ChatCompletionMessageParam[] = [
    { role: "user", content: prompt }
  ];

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
      if (toolCall.type !== "function") continue;

      const toolName = toolCall.function.name;

      if (!isToolName(toolName)) continue;

      const result = runTool(toolName, toolCall.function.arguments);
      messages.push({
        role: "tool",
        tool_call_id: toolCall.id,
        content: result
      });
    }
  }

  process.exit(0);
}

main();
