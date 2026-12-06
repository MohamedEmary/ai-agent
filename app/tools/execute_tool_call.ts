import type OpenAI from "openai";
import { errorMessage } from "../helpers/error_message";
import { isToolName, toolHandlers } from "./tool_handlers";

export function executeToolCall(
  toolCall: OpenAI.ChatCompletionMessageToolCall
): string {
  if (toolCall.type !== "function") {
    return "tools: unsupported tool call type";
  }
  if (!isToolName(toolCall.function.name)) {
    return `tools: unknown tool "${toolCall.function.name}"`;
  }

  try {
    const handler = toolHandlers[toolCall.function.name];
    const args = JSON.parse(toolCall.function.arguments);
    return handler(args);
  } catch (err) {
    return errorMessage(err);
  }
}
