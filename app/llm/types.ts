export type ToolSpec = {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  strict?: boolean;
};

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

export type SystemMessage = {
  role: "system";
  content: string;
};

export type UserMessage = {
  role: "user";
  content: string;
};

export type AssistantMessage = {
  role: "assistant";
  content: string | null;
  toolCalls?: ToolCall[];
};

export type ToolMessage = {
  role: "tool";
  toolCallId: string;
  content: string;
};

export type Message =
  | SystemMessage
  | UserMessage
  | AssistantMessage
  | ToolMessage;

export type LlmClient = {
  complete: (
    messages: readonly Message[],
    tools: readonly ToolSpec[]
  ) => Promise<AssistantMessage>;
};
