import { z } from "zod";

import { formatZodError } from "@/helpers/format_zod_error";

export const DEFAULT_BASE_URL = "https://openrouter.ai/api/v1";
export const DEFAULT_MODEL = "anthropic/claude-haiku-4.5";
export const DEFAULT_MAX_TURNS = 50;
export const LSP_REQUEST_TIMEOUT_MS = 10_000;

// Matches http or https URL protocols.
const HTTP_PROTOCOL = /^https?$/;
const HTTP_URL = z.url({
  protocol: HTTP_PROTOCOL,
  error: "must be a valid HTTP(S) URL"
});

const ENV_SCHEMA = z.object({
  OPENROUTER_API_KEY: z.string({ error: "not set in .env or environment" }),
  OPENROUTER_BASE_URL: HTTP_URL.default(DEFAULT_BASE_URL),
  OPENROUTER_MODEL: z.string().default(DEFAULT_MODEL),
  MAX_TURNS: z.coerce.number().int().min(1).default(DEFAULT_MAX_TURNS),
  LSP_URL: HTTP_URL.optional()
});

/** Reads and validates runtime configuration from `process.env`, throwing on missing or invalid values. */
export function readConfig(): Config {
  const parsed = ENV_SCHEMA.safeParse({
    OPENROUTER_API_KEY: readEnv("OPENROUTER_API_KEY"),
    OPENROUTER_BASE_URL: readEnv("OPENROUTER_BASE_URL"),
    OPENROUTER_MODEL: readEnv("OPENROUTER_MODEL"),
    MAX_TURNS: readEnv("MAX_TURNS"),
    LSP_URL: readEnv("LSP_URL")
  });
  if (!parsed.success) throw new Error(formatZodError(parsed.error));

  const {
    OPENROUTER_API_KEY: apiKey,
    OPENROUTER_BASE_URL: baseURL,
    OPENROUTER_MODEL: model,
    MAX_TURNS: maxTurns,
    LSP_URL: lspUrl
  } = parsed.data;

  if (lspUrl) return { apiKey, baseURL, model, maxTurns, lspUrl };

  return { apiKey, baseURL, model, maxTurns };
}

function readEnv(key: keyof z.input<typeof ENV_SCHEMA>): string | undefined {
  const value = process.env[key]?.trim();
  return value || undefined;
}

/** Runtime configuration loaded from environment variables at startup. */
export type Config = {
  readonly apiKey: string;
  readonly baseURL: string;
  readonly model: string;
  readonly maxTurns: number;
  readonly lspUrl?: string;
};
