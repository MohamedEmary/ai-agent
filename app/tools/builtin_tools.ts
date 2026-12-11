import { bashTool } from "./builtin/bash";
import { readFileTool } from "./builtin/read_file";
import { writeFileTool } from "./builtin/write_file";
import type { Tool } from "./types";

export const builtinTools: readonly Tool[] = [
  readFileTool,
  writeFileTool,
  bashTool
];
