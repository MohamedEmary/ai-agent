import { bash } from "./handlers/bash";
import { readFile } from "./handlers/read_file";
import { ToolName, type ToolHandler } from "../types";
import { writeFile } from "./handlers/write_file";

export const toolHandlers: Record<ToolName, ToolHandler> = {
  [ToolName.ReadFile]: readFile,
  [ToolName.WriteFile]: writeFile,
  [ToolName.Bash]: bash
};

export function isToolName(value: string): value is ToolName {
  return Object.hasOwn(toolHandlers, value);
}
