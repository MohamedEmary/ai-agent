/** Resolves a slash-command `name` to its body before argument substitution, or `null` when unknown or unavailable. */
export type CommandResolver = (name: string) => string | null;
