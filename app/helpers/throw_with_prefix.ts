import type { ThrowPrefix } from "../types";
import { errorMessage } from "./error_message";

export function throwWithPrefix(prefix: ThrowPrefix, err: unknown): never {
  throw new Error(`${prefix}: ${errorMessage(err)}`);
}
