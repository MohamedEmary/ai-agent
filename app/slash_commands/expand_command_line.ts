import { substituteArgs } from "@/helpers/substitute_args";
import { parseCommandLine } from "@/slash_commands/parse_command_line";
import type { CommandResolver } from "@/slash_commands/types";

export function expandCommandLine(
  prompt: string,
  resolveCommand: CommandResolver
): string[] | null {
  const bodies: string[] = [];
  let args = "";

  for (const { name, rest } of parseCommandLine(prompt)) {
    const body = resolveCommand(name);
    if (body === null) break; // first miss ends the run; its text stays in args
    bodies.push(body);
    args = rest; // rest of the last resolved token
  }

  if (!bodies.length) return null;
  return bodies.map((body) => substituteArgs(body, args));
}
