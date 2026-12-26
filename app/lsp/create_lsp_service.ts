import { readFileSync, realpathSync } from "node:fs";
import { extname, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { isRecord } from "@/helpers/is_record";
import type { LSPClient } from "@/lsp/lsp_client";
import type { LspPositionParams, LspService } from "@/lsp/types";

/** Creates an `LspService` backed by the supplied `LSPClient` transport. */
export function createLspService(
  client: LSPClient,
  workspaceRoot: string
): LspService {
  const absoluteWorkspaceRoot = resolve(workspaceRoot);
  const openVersions = new Map<string, number>();

  function resolveDocument(filePath: string): DocumentPaths {
    const absolutePath = resolve(absoluteWorkspaceRoot, filePath);
    return {
      absolutePath,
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
    openVersions.set(doc.uri, 1);
  }

  async function ensureDocumentOpen(doc: DocumentPaths) {
    if (openVersions.has(doc.uri)) return;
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
    const currentVersion = openVersions.get(doc.uri);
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
    openVersions.set(doc.uri, nextVersion);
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

  return { goToDefinition, findReferences, syncDocument };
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

type DocumentPaths = {
  readonly absolutePath: string;
  readonly uri: string;
};
