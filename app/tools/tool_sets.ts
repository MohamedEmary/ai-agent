import { bashTool } from "@/tools/builtin/bash";
import { readFileTool } from "@/tools/builtin/read_file";
import { skillTool } from "@/tools/builtin/skill";
import { writeFileTool } from "@/tools/builtin/write_file";
import type { Tool } from "@/tools/types";

export const builtinTools: readonly Tool[] = [
  readFileTool,
  writeFileTool,
  bashTool,
  skillTool
];

export const subagentTools: readonly Tool[] = builtinTools.filter(
  (tool) => tool !== skillTool
);
