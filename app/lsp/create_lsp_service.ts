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
  const root = resolve(workspaceRoot);
  const openedUris = new Set<string>();

  async function ensureDocumentOpen(absolutePath: string, uri: string) {
    if (openedUris.has(uri)) return;
    const extension = extname(absolutePath).toLowerCase();
    const languageId = client.extensionToLanguage[extension];
    if (!languageId) {
      throw new Error(`unsupported file extension: ${extension}`);
    }
    const text = readFileSync(absolutePath, "utf8");
    await client.notify("textDocument/didOpen", {
      textDocument: {
        uri,
        languageId,
        version: 1,
        text
      }
    });
    // Record the URI only after notify succeeds.
    openedUris.add(uri);
  }

  async function openPositionDocument(params: LspPositionParams) {
    const absolutePath = resolve(root, params.filePath);
    const uri = pathToFileURL(absolutePath).href;
    await ensureDocumentOpen(absolutePath, uri);
    return {
      textDocument: { uri },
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
    const location = parseDefinitionLocation(response);
    const { relativePath, line, character } = toDisplayLocation(root, location);
    return `Defined in ${relativePath}:${line}:${character}`;
  }

  async function findReferences(params: LspPositionParams): Promise<string> {
    const requestParams = await openPositionDocument(params);
    const response = await client.request("textDocument/references", {
      ...requestParams,
      context: { includeDeclaration: true }
    });
    const locations = parseReferenceLocations(response);
    if (locations.length === 0) return "No references found.";
    const displayLocations = locations.map((location) =>
      toDisplayLocation(root, location)
    );
    return formatReferences(displayLocations);
  }

  return { goToDefinition, findReferences };
}

function isLspLocation(value: unknown): value is LspLocation {
  if (!isRecord(value) || typeof value.uri !== "string") return false;
  if (!isRecord(value.range) || !isRecord(value.range.start)) return false;
  const start = value.range.start;
  return typeof start.line === "number" && typeof start.character === "number";
}

function parseDefinitionLocation(result: unknown): LspLocation {
  if (!isLspLocation(result)) {
    throw new Error("unexpected definition response");
  }
  return result;
}

function parseReferenceLocations(result: unknown): readonly LspLocation[] {
  if (result === null) return [];
  if (!Array.isArray(result) || !result.every(isLspLocation)) {
    throw new Error("unexpected references response");
  }
  return result;
}

function toDisplayLocation(
  root: string,
  location: LspLocation
): DisplayLocation {
  const targetPath = fileURLToPath(location.uri);
  const relativePath = toRelativePath(root, targetPath);
  const { start } = location.range;
  return {
    relativePath,
    line: start.line + 1,
    character: start.character + 1
  };
}

function formatReferences(locations: readonly DisplayLocation[]): string {
  const grouped = new Map<string, DisplayLocation[]>();
  for (const location of locations) {
    const entries = grouped.get(location.relativePath); // get array of entries for this file path
    if (entries) entries.push(location);
    else grouped.set(location.relativePath, [location]);
  }

  const referenceWord = locations.length === 1 ? "reference" : "references";
  const fileWord = grouped.size === 1 ? "file" : "files";
  const sections = [
    `Found ${locations.length} ${referenceWord} across ${grouped.size} ${fileWord}:`
  ];
  for (const [relativePath, entries] of grouped) {
    const lines = entries.map(
      (entry) => `  Line ${entry.line}:${entry.character}`
    );
    sections.push(`${relativePath}:\n${lines.join("\n")}`);
  }
  return sections.join("\n\n");
}

function toRelativePath(root: string, targetPath: string): string {
  let relativePath: string;
  try {
    relativePath = relative(realpathSync(root), realpathSync(targetPath));
  } catch {
    relativePath = relative(root, targetPath);
  }
  return relativePath.split(sep).join("/");
}

type LspLocation = {
  readonly uri: string;
  readonly range: {
    readonly start: {
      readonly line: number;
      readonly character: number;
    };
  };
};

type DisplayLocation = {
  readonly relativePath: string;
  readonly line: number;
  readonly character: number;
};
