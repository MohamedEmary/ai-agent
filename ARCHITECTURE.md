# Architecture

This program is a small LLM coding assistant. It sends a prompt to an
OpenAI-compatible API, lets the model call tools, and prints the answer.

## Runtime

- Language: TypeScript, executed directly by Bun. No build step.
- Entry: `bun run dev -- -p "<prompt>"` (or `bun run app/main.ts -p "<prompt>"`).
- Node alternative: Node 22.18 or newer runs `app/main.ts` directly with type
  stripping, no flags. Add `--env-file=.env` to load local settings.

## Files

| File                                             | Role                                                                    |
| ------------------------------------------------ | ----------------------------------------------------------------------- |
| `app/main.ts`                                    | Entry point. Reads arguments and env, calls the model, runs tool calls. |
| `app/tools/types.ts`                             | `ToolName` values, `ToolHandler` signature, `ToolDefinition` type.      |
| `app/tools/tool_definitions.ts`                  | `tools` array sent to the model in each request.                        |
| `app/tools/tool_handlers.ts`                     | Tool name guard and the handler lookup used by `runTool`.               |
| `app/tools/run_tool.ts`                          | `runTool`. Parses tool arguments and calls the matching handler.        |
| `app/tools/execute_tool_call.ts`                 | Answers one model tool call with a result or error text.                |
| `app/tools/handlers/read_file.ts`                | `readFile` handler. Reads one file as UTF-8 text.                       |
| `app/tools/handlers/write_file.ts`               | `writeFile` handler. Writes UTF-8 text to one file.                     |
| `app/tools/handlers/bash.ts`                     | `bash` handler. Runs a shell command in the working directory.          |
| `app/tools/handlers/resolve_inside_workspace.ts` | Rejects paths outside the workspace root.                               |

## Request flow

```mermaid
sequenceDiagram
  participant Shell
  participant Main as app/main.ts
  participant API as OpenAI API
  participant Tool as app/tools/handlers/

  Shell->>Main: -p <prompt>
  loop until the model answers without tool calls
    Main->>API: chat.completions.create(messages, tools)
    API-->>Main: assistant message
    alt message has tool_calls
      Main->>Tool: runTool(name, arguments)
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
`.env` is gitignored. `.env.example` lists the keys; an empty value falls back
to the default in `app/main.ts`.

## Tool design

`app/tools/types.ts` holds `ToolDefinition`: the OpenAI function tool interface
intersected with `{ function: { name: ToolName } }`.

`app/tools/tool_definitions.ts` lists the tools as `satisfies ToolDefinition[]`,
so the SDK shape is checked and a name outside `ToolName` fails the type check.

`app/tools/tool_handlers.ts` maps each `ToolName` to its handler. The map is a
`Record<ToolName, ToolHandler>`, so TypeScript rejects a missing or extra tool,
and `isToolName` reads the set of valid names from the map with `Object.hasOwn`.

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
