import { z } from "zod";

import { parseArgs } from "@/tools/parse_args";
import type { Tool } from "@/tools/types";

/** Builds a `Tool` from a Zod object schema and typed `execute` handler. */
export function defineTool<S extends z.ZodObject>(config: ToolConfig<S>): Tool {
  const { $schema: _, ...parameters } = z.toJSONSchema(config.schema, {
    // Target JSON Schema draft-7 for broad LLM provider compatibility (same as OpenAI's Zod helpers:
    // https://zod.dev/json-schema#target) and strip `$schema`, which some providers reject.
    target: "draft-7"
  });

  return {
    name: config.name,
    description: config.description,
    parameters,
    strict: config.strict,
    execute(args) {
      return config.execute(parseArgs(args, config.schema));
    }
  };
}

type ToolConfig<S extends z.ZodObject> = {
  readonly name: string;
  readonly description: string;
  readonly schema: S;
  readonly strict?: boolean;
  readonly execute: (args: z.infer<S>) => string | Promise<string>;
};
