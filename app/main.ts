import { createOpenAIClient } from "@/llm/openai_client";
import { runAgentLoop } from "@/agent_loop";
import { buildMessages } from "@/build_messages";
import { readConfig } from "@/config";
import { readPrompt } from "@/read_prompt";
import { loadSkills } from "@/skills/load_skills";
import { createCommandResolver } from "@/slash_commands/resolve_command";
import { builtinTools } from "@/tools/builtin_tools";
import { createToolRegistry } from "@/tools/registry";

async function main() {
  const config = readConfig();
  const prompt = readPrompt();
  const skills = loadSkills();
  // Create the resolver once. Future command sources change only this factory,
  // not buildMessages.
  const resolveCommand = createCommandResolver(skills);
  const messages = buildMessages(prompt, skills, resolveCommand);

  const toolRegistry = createToolRegistry(builtinTools, {
    workspaceRoot: process.cwd(),
    skills
  });

  const llmClient = createOpenAIClient(config);
  const answer = await runAgentLoop(llmClient, messages, toolRegistry);
  console.log(answer);
}

await main();
