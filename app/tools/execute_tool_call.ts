import type OpenAI from "openai";
import { isToolName, toolHandlers } from "./tool_handlers";

export function executeToolCall(
  toolCall: OpenAI.ChatCompletionMessageToolCall
): string {
  if (toolCall.type !== "function") {
    return "Error: unsupported tool call type";
  }
  if (!isToolName(toolCall.function.name)) {
    return `Error: unknown tool "${toolCall.function.name}"`;
  }

  try {
    const handler = toolHandlers[toolCall.function.name];
    const args = JSON.parse(toolCall.function.arguments);
    const result = handler(args);
    return result;
  } catch (err) {
    return err instanceof Error ? err.message : String(err);
  }
}
