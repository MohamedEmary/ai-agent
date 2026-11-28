import { readFile } from "./read_file.ts";
import { ToolName, type ToolHandler } from "./types.ts";

const toolHandlers: Record<ToolName, ToolHandler> = {
  [ToolName.ReadFile]: readFile
};

export function isToolName(value: string): value is ToolName {
  return Object.hasOwn(toolHandlers, value);
}

export function getToolHandler(toolName: ToolName): ToolHandler {
  return toolHandlers[toolName];
}
