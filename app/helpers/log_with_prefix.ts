import { errorMessage } from "@/helpers/error_message";
import type { LogPrefix } from "@/types";

/** Logs a recoverable error to stderr formatted as `<prefix>: <message>`. */
export function logWithPrefix(prefix: LogPrefix, err: unknown): void {
  console.error(`${prefix}: ${errorMessage(err)}`);
}
