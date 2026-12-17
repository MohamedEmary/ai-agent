import type { LogPrefix } from "@/types";
import { errorMessage } from "@/helpers/error_message";

export function logWithPrefix(prefix: LogPrefix, err: unknown): void {
  console.error(`${prefix}: ${errorMessage(err)}`);
}
