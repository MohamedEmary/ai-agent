import { readFileSync, realpathSync } from "node:fs";
import { extname, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { z } from "zod";

import { logWithPrefix } from "@/helpers/log_with_prefix";
import type { LSPClient } from "@/lsp/lsp_client";
import { parseLspResponse } from "@/lsp/parse_lsp_response";
import type { LspPositionParams, LspService } from "@/lsp/types";

const NON_NEGATIVE_INT = z.int().nonnegative();

const LSP_RANGE_SCHEMA = z.object({
  start: z.object({
    line: NON_NEGATIVE_INT,
    character: NON_NEGATIVE_INT
  })
});

const LSP_LOCATION_SCHEMA = z.object({
  uri: z.string(),
  range: LSP_RANGE_SCHEMA
});

const LSP_LOCATIONS_SCHEMA = z.array(LSP_LOCATION_SCHEMA).nullable(); // accepts null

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
    const location = parseLspResponse(
      response,
      LSP_LOCATION_SCHEMA,
      "location"
    );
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
    const locations =
      parseLspResponse(response, LSP_LOCATIONS_SCHEMA, "locations") ?? [];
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

type LspLocation = z.infer<typeof LSP_LOCATION_SCHEMA>;

type DisplayLocation = {
  readonly relativePath: string;
  readonly line: number;
  readonly character: number;
};

type LspDiagnostic = z.infer<typeof LSP_DIAGNOSTIC_SCHEMA>;

type NotificationsResponse = z.infer<typeof NOTIFICATIONS_RESPONSE_SCHEMA>;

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
