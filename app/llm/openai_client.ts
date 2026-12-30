import OpenAI from "openai";

import { throwWithPrefix } from "@/helpers/throw_with_prefix";
import type {
  AssistantMessage,
  LlmClient,
  Message,
  ToolCall,
  ToolSpec
} from "@/llm/types";

/** Creates an OpenAI-backed `LlmClient` adapter from runtime config. */
export function createOpenAIClient(config: OpenAIClientConfig): LlmClient {
  const client = new OpenAI({
    apiKey: config.apiKey,
    baseURL: config.baseURL
  });

  return {
    async complete(
      messages: readonly Message[],
      tools: readonly ToolSpec[]
    ): Promise<AssistantMessage> {
      const response = await client.chat.completions.create({
        model: config.model,
        messages: messages.map(toOpenAIMessage),
        tools: tools.map(toOpenAITool)
      });

      const message = response.choices[0]?.message;
      if (!message) {
        throwWithPrefix("llm", "empty choices in model response");
      }

      const toolCalls = message.tool_calls?.map(fromOpenAIToolCall);

      return {
        role: "assistant",
        content: message.content ?? null,
        toolCalls
      };
    }
  };
}

function fromOpenAIToolCall(
  tc: OpenAI.ChatCompletionMessageToolCall
): ToolCall {
  if (tc.type !== "function") {
    return { id: tc.id, type: "unsupported" };
  }
  return {
    id: tc.id,
    type: "function",
    name: tc.function.name,
    arguments: tc.function.arguments
  };
}

function toOpenAIMessage(msg: Message): OpenAI.ChatCompletionMessageParam {
  switch (msg.role) {
    case "system":
      return { role: "system", content: msg.content };
    case "user":
      return { role: "user", content: msg.content };
    case "tool":
      return {
        role: "tool",
        tool_call_id: msg.toolCallId,
        content: msg.content
      };
    case "assistant": {
      const toolCalls = msg.toolCalls
        // filter out unsupported tool calls
        ?.filter((tc) => tc.type === "function")
        .map((tc) => ({
          id: tc.id,
          type: "function" as const,
          function: {
            name: tc.name,
            arguments: tc.arguments
          }
        }));

      if (toolCalls?.length) {
        return {
          role: "assistant",
          content: msg.content,
          tool_calls: toolCalls
        };
      }
      return { role: "assistant", content: msg.content };
    }
  }
}

function toOpenAITool(tool: ToolSpec): OpenAI.ChatCompletionFunctionTool {
  return {
    type: "function",
    function: {
      name: tool.name,
      description: tool.description,
      parameters: tool.parameters,
      strict: tool.strict
    }
  };
}

type OpenAIClientConfig = {
  readonly apiKey: string;
  readonly baseURL: string;
  readonly model: string;
};
