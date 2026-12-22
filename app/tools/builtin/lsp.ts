import type { LspService } from "@/lsp/types";
import { parseArgs } from "@/tools/parse_args";
import type { Tool } from "@/tools/types";

const PARAMETERS = {
  type: "object",
  properties: {
    operation: {
      type: "string",
      enum: ["goToDefinition"]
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

export function createLspTool(lsp: LspService): Tool {
  return {
    name: "LSP",
    description:
      "Find where a symbol at a given file position is defined. Input line and character are one-based UTF-16; returned ranges are zero-based. Add 1 to each returned coordinate before reusing it as input.",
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
