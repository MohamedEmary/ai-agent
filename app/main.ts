import OpenAI from "openai";
import { tools } from "./tools/tools.ts";
import { readFile } from "./tools/read_file.ts";
import { ToolName } from "./tools/types.ts";

async function main() {
  const [, , flag, prompt] = process.argv;

  const apiKey = process.env.OPENROUTER_API_KEY;
  const baseURL =
    process.env.OPENROUTER_BASE_URL ?? "https://openrouter.ai/api/v1";

  const model = process.env.OPENROUTER_MODEL ?? "anthropic/claude-haiku-4.5";

  if (!apiKey) {
    throw new Error(
      "OPENROUTER_API_KEY is not set. Set it in .env or your environment."
    );
  }
  if (flag !== "-p" || !prompt) {
    throw new Error("error: -p flag is required");
  }

  const client = new OpenAI({
    apiKey: apiKey,
    baseURL: baseURL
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
      if (
        toolCall.type !== "function" ||
        toolCall.function.name !== ToolName.ReadFile
      ) {
        continue;
      }
      const args: { path?: unknown } = JSON.parse(toolCall.function.arguments);
      if (typeof args.path !== "string") {
        throw new Error(`${ToolName.ReadFile}: expected { path: string }`);
      }
      const result = readFile(args.path);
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
