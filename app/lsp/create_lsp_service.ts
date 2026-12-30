import { readFileSync, realpathSync } from "node:fs";
import { extname, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { z } from "zod";

import { createDiagnosticsTracker } from "@/lsp/create_diagnostics_tracker";
import { parseLspResponse } from "@/lsp/parse_lsp_response";
import { LSP_RANGE_SCHEMA } from "@/lsp/schemas";
import type { LspClient, LspPositionParams, LspService } from "@/lsp/types";

const LSP_LOCATION_SCHEMA = z.object({
  uri: z.string(),
  range: LSP_RANGE_SCHEMA
});

const LSP_LOCATIONS_SCHEMA = z.array(LSP_LOCATION_SCHEMA).nullable(); // accepts null

/** Creates an `LspService` backed by the supplied `LspClient` transport. */
export function createLspService(
  client: LspClient,
  workspaceRoot: string
): LspService {
  const openVersions = new Map<string, number>();
  const realWorkspaceRoot = toRealPath(workspaceRoot);
  const collectDiagnostics = createDiagnosticsTracker({
    client,
    openVersions,
    toRelativePath: (filePath) => toRelativePath(realWorkspaceRoot, filePath)
  });

  function resolveDocument(filePath: string): DocumentPaths {
    const absolutePath = resolve(workspaceRoot, filePath);
    return {
      absolutePath,
      relativePath: toRelativePath(realWorkspaceRoot, absolutePath),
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
      realWorkspaceRoot,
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
      toDisplayLocation(realWorkspaceRoot, location)
    );
    return formatReferences(displayLocations);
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

function toRelativePath(realWorkspaceRoot: string, filePath: string): string {
  return relative(realWorkspaceRoot, toRealPath(filePath)).split(sep).join("/");
}

function toRealPath(path: string): string {
  try {
    return realpathSync(path);
  } catch {
    // Keep the original path when it cannot be resolved (for example, deleted files).
    return path;
  }
}

type LspLocation = z.infer<typeof LSP_LOCATION_SCHEMA>;

type DisplayLocation = {
  readonly relativePath: string;
  readonly line: number;
  readonly character: number;
};

type DocumentPaths = {
  readonly absolutePath: string;
  readonly relativePath: string;
  readonly uri: string;
};
