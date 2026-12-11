import type OpenAI from "openai";
import type { ToolRegistry } from "./tools/types";

export async function runAgentLoop(
  client: OpenAI,
  model: string,
  messages: OpenAI.ChatCompletionMessageParam[],
  toolRegistry: ToolRegistry
): Promise<void> {
  while (true) {
    const response = await client.chat.completions.create({
      model,
      messages,
      tools: toolRegistry.definitions
    });

    const message = response.choices[0]?.message;
    if (!message) throw new Error("agent: empty choices in model response");

    messages.push(message);
    const toolCalls = message.tool_calls;

    if (!toolCalls?.length) {
      console.log(message.content);
      break;
    }

    for (const toolCall of toolCalls) {
      messages.push({
        role: "tool",
        tool_call_id: toolCall.id,
        content: toolRegistry.execute(toolCall)
      });
    }
  }
}
