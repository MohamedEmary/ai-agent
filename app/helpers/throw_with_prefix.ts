import { errorMessage } from "@/helpers/error_message";
import type { ThrowPrefix } from "@/types";

export function throwWithPrefix(prefix: ThrowPrefix, err: unknown): never {
  throw new Error(`${prefix}: ${errorMessage(err)}`);
}
