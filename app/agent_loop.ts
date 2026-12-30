import { DEFAULT_MAX_TURNS } from "@/config";
import { throwWithPrefix } from "@/helpers/throw_with_prefix";
import type { LlmClient, Message, ToolMessage } from "@/llm/types";
import type { ToolRegistry } from "@/tools/types";

/** Runs tool-calling turns until the model answers without tool calls, throwing if `maxTurns` is exceeded. */
export async function runAgentLoop(
  llmClient: LlmClient,
  messages: readonly Message[],
  toolRegistry: ToolRegistry,
  options: AgentLoopOptions = {}
): Promise<string> {
  const maxTurns = options.maxTurns ?? DEFAULT_MAX_TURNS;
  const collectFeedback = options.collectFeedback;
  const history: Message[] = [...messages];

  for (let turn = 0; turn < maxTurns; turn++) {
    const message = await llmClient.complete(history, toolRegistry.definitions);
    history.push(message);

    const toolCalls = message.toolCalls;
    if (!toolCalls?.length) return message.content ?? "";

    const toolMessages: ToolMessage[] = [];
    for (const toolCall of toolCalls) {
      toolMessages.push({
        role: "tool",
        toolCallId: toolCall.id,
        content: await toolRegistry.execute(toolCall)
      });
    }

    if (collectFeedback) {
      // Append LSP feedback to the last tool result
      const feedback = await collectFeedback();
      if (feedback) {
        const lastIndex = toolMessages.length - 1;
        const lastMessage = toolMessages[lastIndex];
        toolMessages[lastIndex] = {
          ...lastMessage,
          content: `${lastMessage.content}\n\n${feedback}`
        };
      }
    }

    history.push(...toolMessages);
  }

  throwWithPrefix("agent", `reached max turns (${maxTurns})`);
}

/** Optional overrides and hooks for `runAgentLoop`. */
export type AgentLoopOptions = {
  readonly maxTurns?: number;
  readonly collectFeedback?: () => Promise<string | null>;
};
