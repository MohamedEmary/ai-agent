import { ToolName, type ToolDefinition } from "../types";

export const tools = [
  {
    type: "function",
    function: {
      name: ToolName.ReadFile,
      description: "Read and return the contents of a file",
      parameters: {
        type: "object",
        properties: {
          file_path: {
            type: "string",
            description: "File path relative to the workspace root"
          }
        },
        required: ["file_path"],
        additionalProperties: false
      },
      strict: true
    }
  },
  {
    type: "function",
    function: {
      name: ToolName.WriteFile,
      description: "Write content to a file",
      parameters: {
        type: "object",
        properties: {
          file_path: {
            type: "string",
            description: "The path of the file to write to"
          },
          content: {
            type: "string",
            description: "The content to write to the file"
          }
        },
        required: ["file_path", "content"],
        additionalProperties: false
      },
      strict: true
    }
  },
  {
    type: "function",
    function: {
      name: ToolName.Bash,
      description: "Execute a shell command",
      parameters: {
        type: "object",
        properties: {
          command: {
            type: "string",
            description: "The command to execute"
          }
        },
        required: ["command"],
        additionalProperties: false
      },
      strict: true
    }
  }
] satisfies ToolDefinition[];
