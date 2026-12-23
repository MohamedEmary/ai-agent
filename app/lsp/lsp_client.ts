/** HTTP client for an external LSP transport server. */
export class LSPClient {
  /** Maps file extensions (for example `.py`) to LSP language identifiers. */
  extensionToLanguage!: Record<string, string>;

  /** Connects to `LSP_URL` and fetches config; returns `null` if unset, throws if empty or unreachable. */
  static async fromEnvironment(): Promise<LSPClient | null> {
    const url = process.env.LSP_URL;
    if (url === undefined) return null;
    if (!url) throw new Error("LSP_URL is set but empty");
    const client = new LSPClient(url);
    const configuration = (await client.call("configuration", {})) as {
      extensionToLanguage: Record<string, string>;
    };
    client.extensionToLanguage = configuration.extensionToLanguage;
    return client;
  }

  /** Private so callers cannot instantiate with `new`; use `fromEnvironment()`. */
  private constructor(private readonly url: string) {}

  /** Sends a JSON POST to `<url>/<action>` with a 10-second timeout; throws the JSON body on non-OK status. */
  async call(action: string, payload: unknown): Promise<unknown> {
    const response = await fetch(`${this.url}/${action}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000)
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
