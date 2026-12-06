import type OpenAI from "openai";
import { executeToolCall } from "./tools/execute_tool_call";
import { tools } from "./tools/tool_definitions";

export async function runAgentLoop(
  client: OpenAI,
  model: string,
  messages: OpenAI.ChatCompletionMessageParam[]
): Promise<void> {
  while (true) {
    const response = await client.chat.completions.create({
      model,
      messages,
      tools
    });

    messages.push(response.choices[0].message);
    const toolCalls = response.choices[0].message.tool_calls;

    if (!toolCalls?.length) {
      console.log(response.choices[0].message.content);
      break;
    }

    for (const toolCall of toolCalls) {
      messages.push({
        role: "tool",
        tool_call_id: toolCall.id,
        content: executeToolCall(toolCall)
      });
    }
  }
}
