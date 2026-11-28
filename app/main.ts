import OpenAI from "openai";
import { tools } from "./tools/tools.ts";
import { readFile } from "./tools/read_file.ts";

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

  const response = await client.chat.completions.create({
    model: model,
    messages: [{ role: "user", content: prompt }],
    tools: tools
  });

  if (!response.choices || response.choices.length === 0) {
    throw new Error("no choices in response");
  }

  const toolCalls = response.choices[0].message.tool_calls;
  if (toolCalls && toolCalls.length > 0) {
    for (const toolCall of toolCalls) {
      if (
        toolCall.type === "function" &&
        toolCall.function.name === "read_file"
      ) {
        console.log(readFile(JSON.parse(toolCall.function.arguments).path));
      }
    }
  } else {
    console.log(response.choices[0].message.content);
  }

  process.exit(0);
}

main();
