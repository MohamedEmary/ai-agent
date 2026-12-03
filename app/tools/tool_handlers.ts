import { bash } from "./handlers/bash.ts";
import { readFile } from "./handlers/read_file.ts";
import { ToolName, type ToolHandler } from "./types.ts";
import { writeFile } from "./handlers/write_file.ts";

const toolHandlers: Record<ToolName, ToolHandler> = {
  [ToolName.ReadFile]: readFile,
  [ToolName.WriteFile]: writeFile,
  [ToolName.Bash]: bash
};

export function isToolName(value: string): value is ToolName {
  return Object.hasOwn(toolHandlers, value);
}

export function getToolHandler(toolName: ToolName): ToolHandler {
  return toolHandlers[toolName];
}
