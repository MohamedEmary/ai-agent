import type { LspService } from "@/lsp/types";
import { parseArgs } from "@/tools/parse_args";
import type { Tool } from "@/tools/types";

const PARAMETERS = {
  type: "object",
  properties: {
    operation: {
      type: "string",
      enum: ["goToDefinition", "findReferences"]
    },
    filePath: {
      type: "string",
      description:
        "Absolute path, or a path relative to the agent's current working directory."
    },
    line: {
      type: "integer",
      minimum: 1,
      description: "1-based line number of the symbol."
    },
    character: {
      type: "integer",
      minimum: 1,
      description:
        "1-based character offset in UTF-16 code units (same as character count for ASCII)."
    }
  },
  required: ["operation", "filePath", "line", "character"],
  additionalProperties: false
} as const;

/** Creates the `LSP` tool exposing `goToDefinition` and `findReferences` via `lsp`. */
export function createLspTool(lsp: LspService): Tool {
  return {
    name: "LSP",
    description:
      "Find where a symbol at a given file position is defined or referenced. Use goToDefinition to jump to a definition and findReferences to list all references (including the declaration). Input and returned line and character coordinates are one-based UTF-16.",
    // `minimum` is rejected by strict JSON schema mode on some providers.
    strict: false,
    parameters: PARAMETERS,
    execute(args) {
      const { filePath, line, character, operation } = parseArgs(
        args,
        PARAMETERS
      );
      if (!filePath.trim()) {
        throw new Error("filePath must be non-empty");
      }
      return lsp[operation]({ filePath, line, character });
    }
  };
}
