import { ToolName, type ToolDefinition } from "./types.ts";

export const tools: ToolDefinition[] = [
  {
    type: "function",
    function: {
      name: ToolName.ReadFile,
      description: "Read and return the contents of a file",
      parameters: {
        type: "object",
        properties: {
          path: {
            type: "string",
            description: "File path relative to the workspace root"
          }
        },
        required: ["path"]
      },
      strict: true
    }
  }
];
