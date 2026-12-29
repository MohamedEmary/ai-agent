import { z } from "zod";

import { LSP_REQUEST_TIMEOUT_MS } from "@/config";
import { formatZodError } from "@/helpers/format_zod_error";

const CONFIGURATION_SCHEMA = z.object({
  extensionToLanguage: z.record(z.string(), z.string())
});

/** HTTP client for an external LSP transport server. */
export class LSPClient {
  /** Maps file extensions (for example `.py`) to LSP language identifiers. */
  extensionToLanguage!: Record<string, string>;

  /** Connects to `url` and fetches configuration; throws if unreachable. */
  static async connect(url: string): Promise<LSPClient> {
    const client = new LSPClient(url);
    const rawConfig = await client.call("configuration", {});
    const parsed = CONFIGURATION_SCHEMA.safeParse(rawConfig);
    if (!parsed.success) {
      throw new Error(
        `unexpected LSP configuration response: ${formatZodError(parsed.error)}`
      );
    }
    client.extensionToLanguage = parsed.data.extensionToLanguage;
    return client;
  }

  /** Private so callers cannot instantiate with `new`; use `connect()`. */
  private constructor(private readonly url: string) {}

  /** Sends a JSON POST to `<url>/<action>` with `LSP_REQUEST_TIMEOUT_MS` timeout; throws the JSON body on non-OK status. */
  async call(action: string, payload: unknown): Promise<unknown> {
    const response = await fetch(`${this.url}/${action}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(LSP_REQUEST_TIMEOUT_MS)
    });
    const result: unknown = await response.json();
    if (!response.ok) throw new Error(JSON.stringify(result));
    return result;
  }

  /** Sends an LSP request and returns its response body. */
  request(method: string, params: unknown) {
    return this.call("request", { method, params });
  }

  /** Sends an LSP notification without expecting a protocol response. */
  notify(method: string, params: unknown) {
    return this.call("notify", { method, params });
  }

  /** Fetches server notifications after cursor `after`, waiting up to `timeoutMs` milliseconds. */
  notifications(after = 0, timeoutMs = 0) {
    return this.call("notifications", { after, timeoutMs });
  }
}
