import { spawnSync } from "node:child_process";
import { parseStringArgs } from "@/tools/parse_string_args";
import type { Tool } from "@/tools/types";

const REQUIRED_ARGS = ["command"] as const;

export const bashTool: Tool = {
  name: "bash",
  description: "Execute a shell command",
  parameters: {
    type: "object",
    properties: {
      command: {
        type: "string",
        description: "The command to execute"
      }
    },
    required: REQUIRED_ARGS,
    additionalProperties: false
  },
  execute(args, ctx) {
    const { command } = parseStringArgs(args, REQUIRED_ARGS);

    // Run the command through the shell in the workspace root and capture its output.
    const result = spawnSync(command, {
      // Without it command arguments like `-r` won't work
      shell: true,
      cwd: ctx.workspaceRoot,
      // By default, spawnSync returns a Buffer, using 'utf8' decodes it to a string
      encoding: "utf8"
    });

    if (result.error) {
      throw result.error;
    }

    const output = `${result.stdout ?? ""}${result.stderr ?? ""}`;
    if (result.status === 0) return output;

    // A process killed by a signal has a null status; report the signal instead.
    const reason =
      result.status === null
        ? `Signal: ${result.signal}`
        : `Exit code: ${result.status}`;
    return [output.trimEnd(), reason]
      .filter((part) => part.length > 0)
      .join("\n");
  }
};
