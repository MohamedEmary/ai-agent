export type Config = {
  apiKey: string;
  baseURL: string;
  model: string;
};

export function readConfig(): Config {
  const apiKey = process.env.OPENROUTER_API_KEY;
  const baseURL =
    process.env.OPENROUTER_BASE_URL || "https://openrouter.ai/api/v1";
  const model = process.env.OPENROUTER_MODEL || "anthropic/claude-haiku-4.5";

  if (!apiKey) {
    throw new Error(
      "OPENROUTER_API_KEY is not set. Set it in .env or your environment."
    );
  }

  return { apiKey, baseURL, model };
}
