# Architecture

This program is a small LLM coding assistant. It sends a prompt to an
OpenAI-compatible API, lets the model call tools, and prints the answer.

## Runtime

- Language: TypeScript, executed directly by Bun. No build step.
- Entry: `bun run dev -- -p "<prompt>"` (or `bun run app/main.ts -p "<prompt>"`).
- Imports are extensionless. Bun resolves `./foo` to `./foo.ts`.

## Files

| File                                      | Role                                                                 |
| ----------------------------------------- | -------------------------------------------------------------------- |
| `app/main.ts`                             | Entry point. Reads arguments and env, runs the agent loop.           |
| `app/types.ts`                            | Shared types: `ToolName`, `ToolHandler`, `ToolDefinition`.  |
| `app/helpers/error_message.ts`            | Returns the message of a caught error as text.                       |
| `app/helpers/throw_with_prefix.ts`        | Throws an error with a `<name>: <message>` prefix.                   |
| `app/helpers/resolve_inside_workspace.ts` | Rejects paths outside the workspace root.                            |
| `app/tools/tool_definitions.ts`           | `tools` array sent to the model in each request.                     |
| `app/tools/tool_handlers.ts`              | Tool name guard and the tool handler map.                            |
| `app/tools/execute_tool_call.ts`          | Parses one model tool call, runs its handler, returns text.          |
| `app/tools/handlers/read_file.ts`         | `readFile` handler. Reads one file as UTF-8 text.                    |
| `app/tools/handlers/write_file.ts`        | `writeFile` handler. Writes UTF-8 text to one file.                  |
| `app/tools/handlers/bash.ts`              | `bash` handler. Runs a shell command in the working directory.       |

## Request flow

```mermaid
sequenceDiagram
  participant Shell
  participant Main as app/main.ts
  participant API as OpenAI API
  participant Tool as app/tools/

  Shell->>Main: -p <prompt>
  loop until the model answers without tool calls
    Main->>API: chat.completions.create(messages, tools)
    API-->>Main: assistant message
    alt message has tool_calls
      Main->>Tool: executeToolCall(toolCall)
      Tool-->>Main: tool result or error text
      Main->>API: tool message with tool_call_id
    else no tool_calls
      Main->>Shell: print message.content
    end
  end
```

## Configuration

`app/main.ts` reads three env variables:

- `OPENROUTER_API_KEY`: required.
- `OPENROUTER_BASE_URL`: optional. Defaults to `https://openrouter.ai/api/v1`.
- `OPENROUTER_MODEL`: optional. Defaults to `anthropic/claude-haiku-4.5`.

Local values live in `.env`. Bun loads it from the current folder.
`.env` is gitignored. `.env.example` lists the keys. Empty values for
`OPENROUTER_BASE_URL` and `OPENROUTER_MODEL` fall back to the defaults in
`app/main.ts`.

## Error messages

`app/helpers/throw_with_prefix.ts` builds every runtime error message. The
shape is `<context>: <message>`. Tools use `tools.<tool name>`, for example
`tools.read_file: expected { path: string }`.

Tool failures go back to the model as tool message text, so the loop continues.
Skills failures are caught in `app/main.ts`, printed to stderr, and the run
continues without skills.

## Tool design

`app/types.ts` holds `ToolDefinition`: the OpenAI function tool interface
intersected with `{ function: { name: ToolName } }`.

`app/tools/tool_definitions.ts` lists the tools as `satisfies ToolDefinition[]`,
so the SDK shape is checked and a name outside `ToolName` fails the type check.

`app/tools/tool_handlers.ts` maps each `ToolName` to its handler. The map is a
`Record<ToolName, ToolHandler>`, so TypeScript rejects a missing or extra tool.
`isToolName` checks a name against the map with `Object.hasOwn`, and
`executeToolCall` runs the handler with `toolHandlers[name]`.

A new tool needs one entry in `ToolName`, one entry in `tools`, one entry in
the handler map, and one implementation file in `app/tools/handlers/`.

## Current state

- The agent loop is in place. After a tool call, the result is sent back as a
  `tool` message with its `tool_call_id`, and the loop repeats until the model
  answers without tool calls.
- The loop has no turn limit.
- Every tool call is answered, including unknown names and handler failures, so
  the loop always continues. Failures come back as error text in the tool
  message.
- `bash` runs each command in `process.cwd()` with the shell, without an
  allowlist or confirmation.
- `main.ts` ends with `process.exit(0)`. Piped output can be cut off when the
  exit runs before the write completes.
