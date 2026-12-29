import { errorMessage } from "@/helpers/error_message";
import type { ThrowPrefix } from "@/types";

/** Throws a new `Error` formatted as `<prefix>: <message>`. */
export function throwWithPrefix(prefix: ThrowPrefix, err: unknown): never {
  throw new Error(`${prefix}: ${errorMessage(err)}`);
}
