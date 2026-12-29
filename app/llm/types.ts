/** Provider-agnostic tool schema passed to an `LlmClient`. */
export type ToolSpec = {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  strict?: boolean;
};

/** Tool call returned by the model; non-function calls map to `type: "unsupported"`. */
export type ToolCall =
  | {
      id: string;
      type: "function";
      name: string;
      arguments: string;
    }
  | {
      id: string;
      type: "unsupported";
    };

/** System instruction message sent to the model. */
export type SystemMessage = {
  role: "system";
  content: string;
};

/** User prompt message sent to the model. */
export type UserMessage = {
  role: "user";
  content: string;
};

/** Model response message, with optional text content and tool calls. */
export type AssistantMessage = {
  role: "assistant";
  content: string | null;
  toolCalls?: ToolCall[];
};

/** Tool execution result linked to a prior call by `toolCallId`. */
export type ToolMessage = {
  role: "tool";
  toolCallId: string;
  content: string;
};

/** Any message exchanged in the conversation history. */
export type Message =
  SystemMessage | UserMessage | AssistantMessage | ToolMessage;

/** App-owned LLM port that executes one completion turn. */
export type LlmClient = {
  complete: (
    messages: readonly Message[],
    tools: readonly ToolSpec[]
  ) => Promise<AssistantMessage>;
};
