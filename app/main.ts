import OpenAI from "openai";
import { runAgentLoop } from "./agent_loop";
import { buildMessages } from "./build_messages";
import { readConfig } from "./config";
import { readPrompt } from "./read_prompt";

async function main() {
  const { apiKey, baseURL, model } = readConfig();
  const prompt = readPrompt();

  const client = new OpenAI({
    apiKey,
    baseURL
  });

  await runAgentLoop(client, model, buildMessages(prompt));

  process.exit(0);
}

main();
