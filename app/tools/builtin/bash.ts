import { spawnSync } from "node:child_process";

import { parseArgs } from "@/tools/parse_args";
import type { Tool } from "@/tools/types";

const PARAMETERS = {
  type: "object",
  properties: {
    command: {
      type: "string",
      description: "The command to execute"
    }
  },
  required: ["command"],
  additionalProperties: false
} as const;

/** Creates the `bash` tool that runs shell commands with `cwd` set to `workspaceRoot`. */
export function createBashTool(workspaceRoot: string): Tool {
  return {
    name: "bash",
    description: "Execute a shell command",
    parameters: PARAMETERS,
    execute(args) {
      const { command } = parseArgs(args, PARAMETERS);

      // Run the command through the shell in the workspace root and capture its output.
      const result = spawnSync(command, {
        // Without it command arguments like `-r` won't work
        shell: true,
        cwd: workspaceRoot,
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
}
