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

  let args: unknown;
  try {
    args = JSON.parse(toolCall.function.arguments);
  } catch (err) {
    return `tools.${toolCall.function.name}: invalid arguments: ${errorMessage(err)}`;
  }

  try {
    const handler = toolHandlers[toolCall.function.name];
    return handler(args);
  } catch (err) {
    return errorMessage(err);
  }
}
