export const DEFAULT_BASE_URL = "https://openrouter.ai/api/v1";
export const DEFAULT_MODEL = "anthropic/claude-haiku-4.5";
export const DEFAULT_MAX_TURNS = 50;
export const LSP_REQUEST_TIMEOUT_MS = 10_000;

// Matches one or more ASCII digits only.
const DIGITS_ONLY = /^\d+$/;

/** Reads and validates runtime configuration from `process.env`, throwing on missing or invalid values. */
export function readConfig(): Config {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "OPENROUTER_API_KEY is not set. Set it in .env or your environment."
    );
  }

  const baseURL = process.env.OPENROUTER_BASE_URL?.trim() || DEFAULT_BASE_URL;
  const model = process.env.OPENROUTER_MODEL?.trim() || DEFAULT_MODEL;
  const maxTurns = parseMaxTurns(process.env.MAX_TURNS);
  const lspUrl = process.env.LSP_URL?.trim();

  if (lspUrl) {
    return { apiKey, baseURL, model, maxTurns, lspUrl };
  }
  return { apiKey, baseURL, model, maxTurns };
}

function parseMaxTurns(raw: string | undefined): number {
  const trimmed = raw?.trim();
  if (!trimmed) return DEFAULT_MAX_TURNS;

  const value = Number(trimmed);
  if (!DIGITS_ONLY.test(trimmed) || !Number.isSafeInteger(value) || value < 1) {
    throw new Error(`MAX_TURNS must be a positive integer, got "${trimmed}".`);
  }
  return value;
}

/** Runtime configuration loaded from environment variables at startup. */
export type Config = {
  readonly apiKey: string;
  readonly baseURL: string;
  readonly model: string;
  readonly maxTurns: number;
  readonly lspUrl?: string;
};
