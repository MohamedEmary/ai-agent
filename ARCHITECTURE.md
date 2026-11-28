# Architecture

This program is a small LLM coding assistant. It sends a prompt to an
OpenAI-compatible API, lets the model call tools, and prints the answer.

## Runtime

- Language: TypeScript, executed directly by Bun. No build step.
- Entry: `bun run dev -- -p "<prompt>"` (or `bun run app/main.ts -p "<prompt>"`).
- Node alternative: Node 22.18 or newer runs `app/main.ts` directly with type
  stripping. The `ToolName` enum needs `--experimental-transform-types`,
  because strip-only mode removes types but cannot emit the enum object.
  Add `--env-file=.env` to load local settings.

## Files

| File                     | Role                                                                    |
| ------------------------ | ----------------------------------------------------------------------- |
| `app/main.ts`            | Entry point. Reads arguments and env, calls the model, runs tool calls. |
| `app/tools/types.ts`     | `ToolName` enum and `ToolDefinition` type.                              |
| `app/tools/tools.ts`     | `tools` array sent to the model in each request.                        |
| `app/tools/read_file.ts` | `readFile` function. Reads one file as UTF-8 text.                      |

## Request flow

```mermaid
sequenceDiagram
  participant Shell
  participant Main as app/main.ts
  participant API as OpenAI API
  participant Tool as app/tools/read_file.ts

  Shell->>Main: -p <prompt>
  Main->>API: chat.completions.create(messages, tools)
  API-->>Main: message
  alt message has tool_calls
    Main->>Tool: readFile(path)
    Tool-->>Main: file contents
    Main->>Shell: print contents
  else no tool_calls
    Main->>Shell: print message.content
  end
```

## Configuration

`app/main.ts` reads three env variables:

- `OPENROUTER_API_KEY`: required.
- `OPENROUTER_BASE_URL`: optional. Defaults to `https://openrouter.ai/api/v1`.
- `OPENROUTER_MODEL`: optional. Defaults to `anthropic/claude-haiku-4.5`.

Local values live in `.env`. Bun loads it from the current folder.
`.env` is gitignored. `.env.example` lists the keys.

## Tool design

`ToolDefinition` reuses the OpenAI function tool type and replaces only the
`name` field with the `ToolName` enum. Result: the array still passes type
checks at `tools:`, and a wrong or misspelled tool name fails the type check.

`app/tools/tools.ts` holds the tool schema sent to the model. A new tool needs
three edits: a `ToolName` member, one entry in `tools`, one implementation file.

## Current state

- One model turn per run. The model can call `read_file`, the program prints
  the file contents, then exits. There is no agent loop yet (stage FF2 is
  open).
- Tool results are not sent back to the model, and the program does not use
  `tool_call_id`.
- `main.ts` ends with `process.exit(0)`. Piped output can be cut off when the
  exit runs before the write completes.
