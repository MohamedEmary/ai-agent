import type { ToolName } from "../types";
import { errorMessage } from "./error_message";

export type ErrorPrefix = `tools.${ToolName}` | `skills.${string}`;

export function throwWithPrefix(prefix: ErrorPrefix, err: unknown): never {
  throw new Error(`${prefix}: ${errorMessage(err)}`);
}
