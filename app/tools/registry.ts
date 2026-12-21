import { resolve } from "node:path";
import { errorMessage } from "@/helpers/error_message";
import { throwWithPrefix } from "@/helpers/throw_with_prefix";
import type { ToolSpec } from "@/llm/types";
import type { Tool, ToolContext, ToolRegistry } from "@/tools/types";

/**
 * Builds a tool registry from plugin modules, centralizing lookup,
 * JSON argument parsing, and `tools.<name>:` error formatting.
 */
export function createToolRegistry(
  tools: readonly Tool[],
  context: ToolContext
): ToolRegistry {
  const normalizedContext: ToolContext = Object.freeze({
    workspaceRoot: resolve(context.workspaceRoot),
    skills: Object.freeze([...context.skills]),
    runSubagent: context.runSubagent
  });
  const toolMap = new Map<string, Tool>();
  const definitions: ToolSpec[] = [];

  for (const tool of tools) {
    if (!tool.name.trim()) {
      throwWithPrefix("tools", "tool name must be non-empty");
    }
    if (toolMap.has(tool.name)) {
      throwWithPrefix("tools", `duplicate tool "${tool.name}"`);
    }
    toolMap.set(tool.name, tool);
    definitions.push({
      name: tool.name,
      description: tool.description,
      parameters: tool.parameters,
      strict: tool.strict ?? true
    });
  }

  return {
    definitions,
    async execute(toolCall) {
      if (toolCall.type !== "function") {
        return "tools: unsupported tool call type";
      }

      const tool = toolMap.get(toolCall.name);
      if (!tool) {
        return `tools: unknown tool "${toolCall.name}"`;
      }

      let args: unknown;
      try {
        args = JSON.parse(toolCall.arguments);
      } catch (err) {
        return `tools.${tool.name}: invalid arguments: ${errorMessage(err)}`;
      }

      try {
        return await tool.execute(args, normalizedContext);
      } catch (err) {
        return `tools.${tool.name}: ${errorMessage(err)}`;
      }
    }
  };
}
