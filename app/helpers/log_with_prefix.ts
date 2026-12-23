import { errorMessage } from "@/helpers/error_message";
import type { LogPrefix } from "@/types";

export function logWithPrefix(prefix: LogPrefix, err: unknown): void {
  console.error(`${prefix}: ${errorMessage(err)}`);
}
