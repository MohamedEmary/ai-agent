export function readPrompt(): string {
  const [, , flag, prompt] = process.argv;

  if (flag !== "-p" || !prompt) {
    throw new Error("-p flag is required");
  }

  return prompt;
}
