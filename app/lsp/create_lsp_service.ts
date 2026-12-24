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

  return { goToDefinition };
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
