import { fileURLToPath } from "node:url";

import { z } from "zod";

import { logWithPrefix } from "@/helpers/log_with_prefix";
import { parseLspResponse } from "@/lsp/parse_lsp_response";
import { LSP_RANGE_SCHEMA, NON_NEGATIVE_INT } from "@/lsp/schemas";
import type { LspClient } from "@/lsp/types";

const LSP_DIAGNOSTIC_SCHEMA = z.object({
  range: LSP_RANGE_SCHEMA,
  message: z.string()
});

const NOTIFICATIONS_RESPONSE_SCHEMA = z.object({
  cursor: NON_NEGATIVE_INT,
  notifications: z.array(z.unknown())
});

const PUBLISH_DIAGNOSTICS_SCHEMA = z.object({
  method: z.literal("textDocument/publishDiagnostics"),
  params: z.object({
    uri: z.string(),
    version: NON_NEGATIVE_INT.nullish(), // accepts null or undefined
    diagnostics: z.array(LSP_DIAGNOSTIC_SCHEMA)
  })
});

/** Tracks LSP notification cursor and seen diagnostics, returning only newly reported issues. */
export function createDiagnosticsTracker({
  client,
  openVersions,
  toRelativePath
}: DiagnosticsTrackerDeps) {
  const currentFileDiagnostics = new Map<string, Set<string>>();
  let notificationsCursor = 0;

  async function collectDiagnostics(): Promise<string | null> {
    let parsed: NotificationsResponse;
    try {
      const response = await client.notifications(notificationsCursor, 0);
      parsed = parseLspResponse(
        response,
        NOTIFICATIONS_RESPONSE_SCHEMA,
        "notifications"
      );
    } catch (err: unknown) {
      logWithPrefix("lsp", err);
      return null;
    }
    notificationsCursor = parsed.cursor;

    const latestFileDiagnostics = collectLatestDiagnostics(
      parsed.notifications,
      openVersions,
      toRelativePath
    );
    const newFileDiagnostics = new Map<string, string[]>();
    for (const [relativePath, diagnostics] of latestFileDiagnostics) {
      const { nextKeys, newLines } = diffFileDiagnostics(
        currentFileDiagnostics.get(relativePath),
        diagnostics
      );
      if (nextKeys.size === 0) currentFileDiagnostics.delete(relativePath);
      else currentFileDiagnostics.set(relativePath, nextKeys);
      if (newLines.length > 0) newFileDiagnostics.set(relativePath, newLines);
    }
    if (newFileDiagnostics.size === 0) return null;
    return formatDiagnostics(newFileDiagnostics);
  }

  return collectDiagnostics;
}

function parsePublishDiagnostics(
  notification: unknown
): PublishDiagnosticsReport | null {
  const parsed = PUBLISH_DIAGNOSTICS_SCHEMA.safeParse(notification);
  if (!parsed.success) return null;
  const { uri, version, diagnostics } = parsed.data.params;
  return {
    uri,
    version: version ?? undefined,
    diagnostics
  };
}

function fileUriToRelativePath(
  uri: string,
  toRelativePath: (absoluteFilePath: string) => string
): string | null {
  if (!uri.startsWith("file://")) return null;
  try {
    return toRelativePath(fileURLToPath(uri));
  } catch {
    return null;
  }
}

function collectLatestDiagnostics(
  notifications: readonly unknown[],
  openVersions: ReadonlyMap<string, number>,
  toRelativePath: (absoluteFilePath: string) => string
): Map<string, readonly LspDiagnostic[]> {
  const latestFileDiagnostics = new Map<string, readonly LspDiagnostic[]>();
  for (const notification of notifications) {
    const report = parsePublishDiagnostics(notification);
    if (!report) continue;

    const relativePath = fileUriToRelativePath(report.uri, toRelativePath);
    if (!relativePath) continue;
    if (
      report.version !== undefined &&
      report.version !== openVersions.get(relativePath)
    ) {
      continue;
    }

    latestFileDiagnostics.set(relativePath, report.diagnostics);
  }
  return latestFileDiagnostics;
}

function diffFileDiagnostics(
  previousKeys: ReadonlySet<string> | undefined,
  diagnostics: readonly LspDiagnostic[]
): FileDiagnosticsDiff {
  const nextKeys = new Set<string>();
  const newLines: string[] = [];
  for (const diagnostic of diagnostics) {
    const line = diagnostic.range.start.line + 1;
    const character = diagnostic.range.start.character + 1;
    const key = `${line}:${character}:${diagnostic.message}`;
    if (nextKeys.has(key)) continue;
    nextKeys.add(key);
    if (!previousKeys?.has(key)) {
      newLines.push(`  [Line ${line}:${character}] ${diagnostic.message}`);
    }
  }
  return { nextKeys, newLines };
}

function formatDiagnostics(
  newFileDiagnostics: ReadonlyMap<string, readonly string[]>
): string {
  const sections: string[] = [];
  for (const [relativePath, lines] of newFileDiagnostics) {
    sections.push(`${relativePath}:\n${lines.join("\n")}`);
  }
  return `<new-diagnostics>The following new diagnostic issues were detected. Use them as feedback to repair your edits:\n\n${sections.join("\n\n")}</new-diagnostics>`;
}

type DiagnosticsTrackerDeps = {
  readonly client: LspClient;
  readonly openVersions: ReadonlyMap<string, number>;
  readonly toRelativePath: (absoluteFilePath: string) => string;
};

type LspDiagnostic = z.infer<typeof LSP_DIAGNOSTIC_SCHEMA>;

type NotificationsResponse = z.infer<typeof NOTIFICATIONS_RESPONSE_SCHEMA>;

type PublishDiagnosticsReport = {
  readonly uri: string;
  readonly version: number | undefined;
  readonly diagnostics: readonly LspDiagnostic[];
};

type FileDiagnosticsDiff = {
  readonly nextKeys: Set<string>;
  readonly newLines: string[];
};
