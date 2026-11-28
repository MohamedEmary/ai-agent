import type OpenAI from "openai";
import { isToolName } from "./tool_handlers.ts";
import { runTool } from "./run_tool.ts";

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
    return runTool(toolCall.function.name, toolCall.function.arguments);
  } catch (err) {
    return err instanceof Error ? err.message : String(err);
  }
}
