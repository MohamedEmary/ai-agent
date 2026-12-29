import type { AgentLoopOptions } from "@/agent_loop";
import { runAgentLoop } from "@/agent_loop";
import { buildMessages } from "@/build_messages";
import { readConfig } from "@/config";
import { createOpenAIClient } from "@/llm/openai_client";
import { connectLsp } from "@/lsp/connect_lsp";
import { readPrompt } from "@/read_prompt";
import { loadSkills } from "@/skills/load_skills";
import { createCommandResolver } from "@/slash_commands/resolve_command";
import { createSkillTool } from "@/tools/builtin/skill";
import { createToolRegistry } from "@/tools/registry";
import { createSharedTools } from "@/tools/tool_sets";

async function main() {
  const config = readConfig();
  const prompt = readPrompt();
  const workspaceRoot = process.cwd();
  const skills = loadSkills(workspaceRoot);
  // Create the resolver once. Future command sources change only this factory,
  // not buildMessages.
  const resolveCommand = createCommandResolver(skills);
  const messages = buildMessages(prompt, skills, resolveCommand);

  const lsp = await connectLsp(workspaceRoot, config.lspUrl);
  let loopOptions: AgentLoopOptions = { maxTurns: config.maxTurns };
  if (lsp) {
    loopOptions = {
      maxTurns: config.maxTurns,
      collectFeedback: () => lsp.collectDiagnostics()
    };
  }

  const llmClient = createOpenAIClient(config);

  const sharedTools = createSharedTools({ workspaceRoot, lsp });
  const subagentRegistry = createToolRegistry(sharedTools);

  const runSubagent = (subPrompt: string) =>
    runAgentLoop(
      llmClient,
      [{ role: "user", content: subPrompt }],
      subagentRegistry,
      loopOptions
    );

  const toolRegistry = createToolRegistry([
    ...sharedTools,
    createSkillTool(skills, runSubagent)
  ]);
  const answer = await runAgentLoop(
    llmClient,
    messages,
    toolRegistry,
    loopOptions
  );
  console.log(answer);
}

await main();
