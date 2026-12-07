export function readPrompt(): string {
  const [, , flag, rawPrompt] = process.argv;
  const prompt = rawPrompt?.trim();

  if (flag !== "-p" || !prompt) {
    throw new Error("-p flag is required");
  }

  return prompt;
}
