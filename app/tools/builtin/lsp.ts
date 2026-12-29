import { z } from "zod";

import type { LspService } from "@/lsp/types";
import { defineTool } from "@/tools/define_tool";
import type { Tool } from "@/tools/types";

const ARGS_SCHEMA = z.object({
  operation: z.enum(["goToDefinition", "findReferences"]),
  filePath: z
    .string()
    .trim()
    .min(1, "must be non-empty")
    .describe(
      "Absolute path, or a path relative to the agent's current working directory."
    ),
  line: z.int().min(1).describe("1-based line number of the symbol."),
  character: z
    .int()
    .min(1)
    .describe(
      "1-based character offset in UTF-16 code units (same as character count for ASCII)."
    )
});

/** Creates the `LSP` tool exposing `goToDefinition` and `findReferences` via `lsp`. */
export function createLspTool(lsp: LspService): Tool {
  return defineTool({
    name: "LSP",
    description:
      "Find where a symbol at a given file position is defined or referenced. Use goToDefinition to jump to a definition and findReferences to list all references (including the declaration). Input and returned line and character coordinates are one-based UTF-16.",
    // `minimum` and `minLength` constraints are rejected by strict JSON schema mode on some providers.
    strict: false,
    schema: ARGS_SCHEMA,
    execute({ filePath, line, character, operation }) {
      return lsp[operation]({ filePath, line, character });
    }
  });
}
