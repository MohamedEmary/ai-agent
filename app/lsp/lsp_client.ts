import { z } from "zod";

import { LSP_REQUEST_TIMEOUT_MS } from "@/config";
import { parseLspResponse } from "@/lsp/parse_lsp_response";
import type { LspClient } from "@/lsp/types";

const CONFIGURATION_SCHEMA = z.object({
  extensionToLanguage: z.record(z.string(), z.string()) // { ".py": "python"}
});

/** Connects to an external LSP HTTP transport server at `url` and fetches its configuration; throws if unreachable. */
export async function connectLspClient(url: string): Promise<LspClient> {
  const rawConfig = await call(url, "configuration", {});
  const configuration = parseLspResponse(
    rawConfig,
    CONFIGURATION_SCHEMA,
    "configuration"
  );

  return {
    extensionToLanguage: Object.freeze(configuration.extensionToLanguage),
    request(method, params) {
      return call(url, "request", { method, params });
    },
    notify(method, params) {
      return call(url, "notify", { method, params });
    },
    notifications(after = 0, timeoutMs = 0) {
      return call(url, "notifications", { after, timeoutMs });
    }
  };
}

// Sends a JSON POST to `<url>/<action>` with `LSP_REQUEST_TIMEOUT_MS` timeout; throws the JSON body on non-OK status.
async function call(
  url: string,
  action: LspAction,
  payload: unknown
): Promise<unknown> {
  const response = await fetch(`${url}/${action}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(LSP_REQUEST_TIMEOUT_MS)
  });
  const result: unknown = await response.json();
  if (!response.ok) throw new Error(JSON.stringify(result));
  return result;
}

type LspAction = "configuration" | "request" | "notify" | "notifications";
