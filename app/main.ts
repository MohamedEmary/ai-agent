import { runAgentLoop } from "@/agent_loop";
import { buildMessages } from "@/build_messages";
import { readConfig } from "@/config";
import { createOpenAIClient } from "@/llm/openai_client";
import { createLspService } from "@/lsp/create_lsp_service";
import { LSPClient } from "@/lsp/lsp_client";
import type { LspService } from "@/lsp/types";
import { readPrompt } from "@/read_prompt";
import { loadSkills } from "@/skills/load_skills";
import { createCommandResolver } from "@/slash_commands/resolve_command";
import { createSkillTool } from "@/tools/builtin/skill";
import { createToolRegistry } from "@/tools/registry";
import { createSharedTools } from "@/tools/tool_sets";

async function main() {
  const config = readConfig();
  const prompt = readPrompt();
  const skills = loadSkills();
  // Create the resolver once. Future command sources change only this factory,
  // not buildMessages.
  const resolveCommand = createCommandResolver(skills);
  const messages = buildMessages(prompt, skills, resolveCommand);

  const workspaceRoot = process.cwd();
  const lspClient = await LSPClient.fromEnvironment();
  let lsp: LspService | undefined;
  if (lspClient) {
    console.error("LSP client connected");
    lsp = createLspService(lspClient, workspaceRoot);
  }

  const llmClient = createOpenAIClient(config);

  const sharedTools = createSharedTools({ workspaceRoot, lsp });
  const subagentRegistry = createToolRegistry(sharedTools);

  const runSubagent = (subPrompt: string) =>
    runAgentLoop(
      llmClient,
      [{ role: "user", content: subPrompt }],
      subagentRegistry
    );

  const toolRegistry = createToolRegistry([
    ...sharedTools,
    createSkillTool(skills, runSubagent)
  ]);
  const answer = await runAgentLoop(llmClient, messages, toolRegistry);
  console.log(answer);
}

await main();
