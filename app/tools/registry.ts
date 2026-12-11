import { resolve } from "node:path";
import type OpenAI from "openai";
import { errorMessage } from "../helpers/error_message";
import { throwWithPrefix } from "../helpers/throw_with_prefix";
import type { Tool, ToolContext, ToolRegistry } from "./types";

/**
 * Builds a tool registry from plugin modules, centralizing lookup,
 * JSON argument parsing, and `tools.<name>:` error formatting.
 */
export function createToolRegistry(
  tools: readonly Tool[],
  context: ToolContext
): ToolRegistry {
  const normalizedContext: ToolContext = Object.freeze({
    workspaceRoot: resolve(context.workspaceRoot)
  });
  const toolMap = new Map<string, Tool>();
  const definitions: OpenAI.ChatCompletionFunctionTool[] = [];

  for (const tool of tools) {
    if (!tool.name.trim()) {
      throwWithPrefix("tools", "tool name must be non-empty");
    }
    if (toolMap.has(tool.name)) {
      throwWithPrefix("tools", `duplicate tool "${tool.name}"`);
    }
    toolMap.set(tool.name, tool);
    definitions.push({
      type: "function",
      function: {
        name: tool.name,
        description: tool.description,
        parameters: tool.parameters,
        strict: tool.strict ?? true
      }
    });
  }

  return {
    definitions,
    execute(toolCall) {
      if (toolCall.type !== "function") {
        return "tools: unsupported tool call type";
      }

      const tool = toolMap.get(toolCall.function.name);
      if (!tool) {
        return `tools: unknown tool "${toolCall.function.name}"`;
      }

      let args: unknown;
      try {
        args = JSON.parse(toolCall.function.arguments);
      } catch (err) {
        return `tools.${tool.name}: invalid arguments: ${errorMessage(err)}`;
      }

      try {
        return tool.execute(args, normalizedContext);
      } catch (err) {
        return `tools.${tool.name}: ${errorMessage(err)}`;
      }
    }
  };
}
