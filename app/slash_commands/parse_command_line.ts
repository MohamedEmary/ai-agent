// Leading `/` followed by the command name in group 1 (`\S+` stops at first whitespace).
// `\s*` skips separating spaces/newlines, and group 2 (`[\s\S]*`) captures the rest
// across newlines so the loop can inspect the next leading `/command`.
const LEADING_COMMAND = /^\/(\S+)\s*([\s\S]*)$/;

/** Tokenizes consecutive leading `/command` prefixes from `prompt`, stopping at the first non-command text. */
export function parseCommandLine(prompt: string): CommandToken[] {
  const tokens: CommandToken[] = [];
  let rest = prompt;
  while (rest.startsWith("/")) {
    // match[0] is the whole string
    // match[1] is the command name
    // match[2] is the rest
    const match = LEADING_COMMAND.exec(rest);
    if (!match) break;
    tokens.push({ name: match[1], rest: match[2] });
    rest = match[2];
  }
  return tokens;
}

type CommandToken = { name: string; rest: string };
