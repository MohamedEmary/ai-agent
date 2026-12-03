import { spawnSync } from "node:child_process";

export function bash(args: unknown): string {
  const command = (args as { command?: unknown } | null)?.command;
  if (typeof command !== "string") {
    throw new Error("bash: expected { command: string }");
  }

  // Run the command through the shell in the current workspace and capture its output.
  const result = spawnSync(command, {
    // Without it command arguments like `-r` won't work
    shell: true,
    cwd: process.cwd(),
    // By default, spawnSync returns a Buffer, using 'utf8' decodes it to a string
    encoding: "utf8"
  });

  if (result.error) {
    throw new Error(`bash: ${result.error.message}`);
  }

  const output = `${result.stdout ?? ""}${result.stderr ?? ""}`;

  if (result.status !== 0) {
    return [output.trimEnd(), `Exit code: ${result.status}`]
      .filter((part) => part.length > 0)
      .join("\n");
  }

  return output;
}
