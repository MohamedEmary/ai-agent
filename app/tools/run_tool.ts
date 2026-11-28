import { getToolHandler } from "./tool_handlers.ts";
import type { ToolName } from "./types.ts";

export function runTool(toolName: ToolName, args: string): string {
  return getToolHandler(toolName)(JSON.parse(args));
}
