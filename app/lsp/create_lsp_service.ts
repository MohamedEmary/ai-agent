import { readFileSync, realpathSync } from "node:fs";
import { extname, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { isRecord } from "@/helpers/is_record";
import { logWithPrefix } from "@/helpers/log_with_prefix";
import type { LSPClient } from "@/lsp/lsp_client";
import type { LspPositionParams, LspService } from "@/lsp/types";

/** Creates an `LspService` backed by the supplied `LSPClient` transport. */
export function createLspService(
  client: LSPClient,
  workspaceRoot: string
): LspService {
  const absoluteWorkspaceRoot = resolve(workspaceRoot);
  const openVersions = new Map<string, number>();
  const currentFileDiagnostics = new Map<string, Set<string>>();
  let notificationsCursor = 0;

  function resolveDocument(filePath: string): DocumentPaths {
    const absolutePath = resolve(absoluteWorkspaceRoot, filePath);
    return {
      absolutePath,
      relativePath: toRelativePath(absoluteWorkspaceRoot, absolutePath),
      uri: pathToFileURL(absolutePath).href
    };
  }

  async function openDocument(
    doc: DocumentPaths,
    languageId: string,
    text: string
  ) {
    await client.notify("textDocument/didOpen", {
      textDocument: {
        uri: doc.uri,
        languageId,
        version: 1,
        text
      }
    });
    // Record the version only after notify succeeds.
    openVersions.set(doc.relativePath, 1);
  }

  async function ensureDocumentOpen(doc: DocumentPaths) {
    if (openVersions.has(doc.relativePath)) return;
    const extension = extname(doc.absolutePath).toLowerCase();
    const languageId = client.extensionToLanguage[extension];
    if (!languageId) {
      throw new Error(`unsupported file extension: ${extension}`);
    }
    const text = readFileSync(doc.absolutePath, "utf8");
    await openDocument(doc, languageId, text);
  }

  async function syncDocument(filePath: string, text: string): Promise<void> {
    const extension = extname(filePath).toLowerCase();
    const languageId = client.extensionToLanguage[extension];
    if (!languageId) return;
    const doc = resolveDocument(filePath);
    const currentVersion = openVersions.get(doc.relativePath);
    if (currentVersion === undefined) {
      await openDocument(doc, languageId, text);
      return;
    }
    const nextVersion = currentVersion + 1;
    await client.notify("textDocument/didChange", {
      textDocument: { uri: doc.uri, version: nextVersion },
      contentChanges: [{ text }]
    });
    // Advance the version only after notify succeeds.
    openVersions.set(doc.relativePath, nextVersion);
  }

  async function openPositionDocument(params: LspPositionParams) {
    const doc = resolveDocument(params.filePath);
    await ensureDocumentOpen(doc);
    return {
      textDocument: { uri: doc.uri },
      position: {
        line: params.line - 1,
        character: params.character - 1
      }
    };
  }

  async function goToDefinition(params: LspPositionParams): Promise<string> {
    const requestParams = await openPositionDocument(params);
    const response = await client.request(
      "textDocument/definition",
      requestParams
    );
    const location = parseLspLocation(response);
    const { relativePath, line, character } = toDisplayLocation(
      absoluteWorkspaceRoot,
      location
    );
    return `Defined in ${relativePath}:${line}:${character}`;
  }

  async function findReferences(params: LspPositionParams): Promise<string> {
    const requestParams = await openPositionDocument(params);
    const response = await client.request("textDocument/references", {
      ...requestParams,
      context: { includeDeclaration: true }
    });
    const locations = parseLspLocations(response);
    if (locations.length === 0) return "No references found.";
    const displayLocations = locations.map((location) =>
      toDisplayLocation(absoluteWorkspaceRoot, location)
    );
    return formatReferences(displayLocations);
  }

  async function collectDiagnostics(): Promise<string | null> {
    let parsed: NotificationsResponse;
    try {
      const response = await client.notifications(notificationsCursor, 0);
      parsed = parseNotificationsResponse(response);
    } catch (err: unknown) {
      logWithPrefix("lsp", err);
      return null;
    }
    notificationsCursor = parsed.cursor;

    const latestFileDiagnostics = collectLatestDiagnostics(
      parsed.notifications,
      absoluteWorkspaceRoot,
      openVersions
    );
    const newFileDiagnostics = diffDiagnostics(
      latestFileDiagnostics,
      currentFileDiagnostics
    );
    if (newFileDiagnostics.size === 0) return null;
    return formatDiagnostics(newFileDiagnostics);
  }

  return {
    goToDefinition,
    findReferences,
    syncDocument,
    collectDiagnostics
  };
}

function isLspRange(value: unknown): value is LspRange {
  if (!isRecord(value) || !isRecord(value.start)) return false;
  const start = value.start;
  return typeof start.line === "number" && typeof start.character === "number";
}

function isLspLocation(value: unknown): value is LspLocation {
  if (!isRecord(value) || typeof value.uri !== "string") return false;
  return isLspRange(value.range);
}

function parseLspLocation(result: unknown): LspLocation {
  if (!isLspLocation(result)) {
    throw new Error("unexpected LSP location response");
  }
  return result;
}

function parseLspLocations(result: unknown): readonly LspLocation[] {
  if (result === null) return [];
  if (!Array.isArray(result) || !result.every(isLspLocation)) {
    throw new Error("unexpected LSP locations response");
  }
  return result;
}

function toDisplayLocation(
  workspaceRoot: string,
  location: LspLocation
): DisplayLocation {
  const absolutePath = fileURLToPath(location.uri);
  const relativePath = toRelativePath(workspaceRoot, absolutePath);
  const { start } = location.range;
  return {
    relativePath,
    line: start.line + 1,
    character: start.character + 1
  };
}

function formatReferences(locations: readonly DisplayLocation[]): string {
  const grouped = new Map<string, string[]>();
  for (const location of locations) {
    const lineText = `  Line ${location.line}:${location.character}`;
    const lines = grouped.get(location.relativePath);
    if (lines) lines.push(lineText);
    else grouped.set(location.relativePath, [lineText]);
  }

  const referenceWord = locations.length === 1 ? "reference" : "references";
  const fileWord = grouped.size === 1 ? "file" : "files";
  const sections = [
    `Found ${locations.length} ${referenceWord} across ${grouped.size} ${fileWord}:`
  ];
  for (const [relativePath, lines] of grouped) {
    sections.push(`${relativePath}:\n${lines.join("\n")}`);
  }
  return sections.join("\n\n");
}

function isLspDiagnostic(value: unknown): value is LspDiagnostic {
  if (!isRecord(value) || typeof value.message !== "string") return false;
  return isLspRange(value.range);
}

function parseNotificationsResponse(result: unknown): NotificationsResponse {
  if (
    !isRecord(result) ||
    typeof result.cursor !== "number" ||
    !Array.isArray(result.notifications)
  ) {
    throw new Error("unexpected LSP notifications response");
  }
  return {
    cursor: result.cursor,
    notifications: result.notifications
  };
}

function parsePublishDiagnostics(
  notification: unknown
): PublishDiagnosticsReport | null {
  if (!isRecord(notification)) return null;
  if (notification.method !== "textDocument/publishDiagnostics") return null;
  const params = notification.params;
  if (!isRecord(params)) return null;
  if (typeof params.uri !== "string") return null;
  if (!Array.isArray(params.diagnostics)) return null;
  if (!params.diagnostics.every(isLspDiagnostic)) return null;

  const version = params.version;
  if (version != null && typeof version !== "number") return null;

  return {
    uri: params.uri,
    version: version ?? undefined,
    diagnostics: params.diagnostics
  };
}

function fileUriToRelativePath(
  workspaceRoot: string,
  uri: string
): string | null {
  if (!uri.startsWith("file://")) return null;
  try {
    return toRelativePath(workspaceRoot, fileURLToPath(uri));
  } catch {
    return null;
  }
}

function collectLatestDiagnostics(
  notifications: readonly unknown[],
  workspaceRoot: string,
  openVersions: ReadonlyMap<string, number>
): Map<string, readonly LspDiagnostic[]> {
  const latestFileDiagnostics = new Map<string, readonly LspDiagnostic[]>();
  for (const notification of notifications) {
    const report = parsePublishDiagnostics(notification);
    if (!report) continue;

    const relativePath = fileUriToRelativePath(workspaceRoot, report.uri);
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

function diffDiagnostics(
  latestFileDiagnostics: ReadonlyMap<string, readonly LspDiagnostic[]>,
  currentFileDiagnostics: Map<string, Set<string>>
): Map<string, string[]> {
  const newFileDiagnostics = new Map<string, string[]>();
  for (const [relativePath, diagnostics] of latestFileDiagnostics) {
    const previousKeys = currentFileDiagnostics.get(relativePath);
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

    if (nextKeys.size === 0) {
      currentFileDiagnostics.delete(relativePath);
    } else {
      currentFileDiagnostics.set(relativePath, nextKeys);
    }
    if (newLines.length > 0) {
      newFileDiagnostics.set(relativePath, newLines);
    }
  }
  return newFileDiagnostics;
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

function toRelativePath(
  workspaceRoot: string,
  absoluteFilePath: string
): string {
  let relativePath: string;
  try {
    relativePath = relative(
      realpathSync(workspaceRoot),
      realpathSync(absoluteFilePath)
    );
  } catch {
    relativePath = relative(workspaceRoot, absoluteFilePath);
  }
  return relativePath.split(sep).join("/");
}

type LspRange = {
  readonly start: {
    readonly line: number;
    readonly character: number;
  };
};

type LspLocation = {
  readonly uri: string;
  readonly range: LspRange;
};

type DisplayLocation = {
  readonly relativePath: string;
  readonly line: number;
  readonly character: number;
};

type LspDiagnostic = {
  readonly range: LspRange;
  readonly message: string;
};

type NotificationsResponse = {
  readonly cursor: number;
  readonly notifications: readonly unknown[];
};

type PublishDiagnosticsReport = {
  readonly uri: string;
  readonly version: number | undefined;
  readonly diagnostics: readonly LspDiagnostic[];
};

type DocumentPaths = {
  readonly absolutePath: string;
  readonly relativePath: string;
  readonly uri: string;
};
