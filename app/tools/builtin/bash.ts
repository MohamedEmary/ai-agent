import { spawnSync } from "node:child_process";

import { z } from "zod";

import { defineTool } from "@/tools/define_tool";
import type { Tool } from "@/tools/types";

const ARGS_SCHEMA = z.object({
  command: z.string().describe("The command to execute")
});

/** Creates the `bash` tool that runs shell commands with `cwd` set to `workspaceRoot`. */
export function createBashTool(workspaceRoot: string): Tool {
  return defineTool({
    name: "bash",
    description: "Execute a shell command",
    schema: ARGS_SCHEMA,
    execute({ command }) {
      // Run the command through the shell in the workspace root and capture its output.
      const result = spawnSync(command, {
        // Without it command arguments like `-r` won't work
        shell: true,
        cwd: workspaceRoot,
        // By default, spawnSync returns a Buffer, using 'utf8' decodes it to a string
        encoding: "utf8"
      });

      if (result.error) throw result.error;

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
  });
}
