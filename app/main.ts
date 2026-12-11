import OpenAI from "openai";
import { runAgentLoop } from "./agent_loop";
import { buildMessages } from "./build_messages";
import { readConfig } from "./config";
import { readPrompt } from "./read_prompt";
import { loadSkills } from "./skills/load_skills";
import { builtinTools } from "./tools/builtin_tools";
import { createToolRegistry } from "./tools/registry";

async function main() {
  const { apiKey, baseURL, model } = readConfig();
  const prompt = readPrompt();
  const skills = loadSkills();
  const toolRegistry = createToolRegistry(builtinTools, {
    workspaceRoot: process.cwd()
  });

  const client = new OpenAI({
    apiKey,
    baseURL
  });

  await runAgentLoop(
    client,
    model,
    buildMessages(prompt, skills),
    toolRegistry
  );

  process.exit(0);
}

main();
