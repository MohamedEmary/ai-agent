import type { LlmClient, Message } from "@/llm/types";
import type { ToolRegistry } from "@/tools/types";

const DEFAULT_MAX_TURNS = 50;

export async function runAgentLoop(
  llmClient: LlmClient,
  messages: readonly Message[],
  toolRegistry: ToolRegistry,
  maxTurns = DEFAULT_MAX_TURNS
): Promise<string> {
  const history: Message[] = [...messages];

  for (let turn = 0; turn < maxTurns; turn++) {
    const message = await llmClient.complete(history, toolRegistry.definitions);
    history.push(message);

    const toolCalls = message.toolCalls;
    if (!toolCalls?.length) {
      return message.content ?? "";
    }

    for (const toolCall of toolCalls) {
      history.push({
        role: "tool",
        toolCallId: toolCall.id,
        content: await toolRegistry.execute(toolCall)
      });
    }
  }

  throw new Error(`agent: reached max turns (${maxTurns})`);
}
