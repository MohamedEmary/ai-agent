export type ParsedSlashCommand = {
  name: string;
  prompt: string;
};

// Group 1: command name up to the first whitespace.
// Group 2: optional prompt after that whitespace. `s` lets it span newlines.
const SLASH_COMMAND = /^\/(\S+)(?:\s+(.*))?$/s;

export function parseSlashCommand(prompt: string): ParsedSlashCommand | null {
  const match = SLASH_COMMAND.exec(prompt);
  if (!match) return null;

  return { name: match[1], prompt: match[2] ?? "" };
}
