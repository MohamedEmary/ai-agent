// Group 1: index inside `$ARGUMENTS[n]`. Group 2: index in shorthand `$n`.
// `g` replaces every placeholder in one pass, so user text is not rescanned.
const PLACEHOLDER = /\$ARGUMENTS\[(\d+)\]|\$ARGUMENTS|\$(\d+)/g;

/**
 * Replaces `$ARGUMENTS`, `$ARGUMENTS[n]`, and `$n` placeholders in `body` in one pass.
 * When `body` has no placeholders, appends non-empty trimmed `args` after a blank line.
 */
export function substituteArgs(body: string, args: string): string {
  const trimmedArgs = args.trim();
  const words = trimmedArgs ? trimmedArgs.split(/\s+/) : [];
  let hasPlaceholder = false;

  const replaced = body.replace(
    PLACEHOLDER,
    (match, group1: string | undefined, group2: string | undefined) => {
      hasPlaceholder = true;
      if (match === "$ARGUMENTS") return trimmedArgs;
      return words[Number(group1 ?? group2)] ?? "";
    }
  );

  if (hasPlaceholder) return replaced;
  return trimmedArgs ? `${body}\n\n${trimmedArgs}` : body;
}
