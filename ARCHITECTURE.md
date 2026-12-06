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
| `app/main.ts`                             | Entry point. Wires config, messages, and the loop, then exits.       |
| `app/config.ts`                           | Reads the three env values.                                          |
| `app/read_prompt.ts`                      | Reads the `-p` flag and the prompt from the command line.            |
| `app/build_messages.ts`                   | Builds the skill system prompt and the first user message.           |
| `app/agent_loop.ts`                       | Sends messages, runs tool calls, prints the final answer.            |
| `app/types.ts`                            | Shared types: `Skill`, `ToolName`, `ToolHandler`, `ToolDefinition`, `ToolPrefix`, `SkillPrefix`, `ThrowPrefix`, `LogPrefix`. |
| `app/helpers/error_message.ts`            | Returns the message of a caught error as text.                       |
| `app/helpers/throw_with_prefix.ts`        | Throws an error with a `<name>: <message>` prefix.                   |
| `app/helpers/log_with_prefix.ts`          | Prints a message with a `<name>: <message>` prefix to stderr.        |
| `app/helpers/resolve_inside_workspace.ts` | Rejects paths outside the workspace root.                            |
| `app/skills/load_skills.ts`               | Reads `.claude/skills/*/SKILL.md` front-matter into `Skill` objects. |
| `app/skills/load_skills_prompt.ts`        | Loads skills, builds the system prompt text, or returns `null`.      |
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
  participant Msgs as app/build_messages.ts
  participant Loop as app/agent_loop.ts
  participant API as OpenAI API
  participant Tool as app/tools/

  Shell->>Main: -p <prompt>
  Main->>Msgs: buildMessages(prompt)
  Msgs-->>Main: system + user messages
  Main->>Loop: runAgentLoop(client, model, messages)
  loop until the model answers without tool calls
    Loop->>API: chat.completions.create(messages, tools)
    API-->>Loop: assistant message
    alt message has tool_calls
      Loop->>Tool: executeToolCall(toolCall)
      Tool-->>Loop: tool result or error text
      Loop->>API: tool message with tool_call_id
    else no tool_calls
      Loop->>Shell: print message.content
    end
  end
```

## Configuration

`app/config.ts` reads three env variables:

- `OPENROUTER_API_KEY`: required.
- `OPENROUTER_BASE_URL`: optional. Defaults to `https://openrouter.ai/api/v1`.
- `OPENROUTER_MODEL`: optional. Defaults to `anthropic/claude-haiku-4.5`.

`app/read_prompt.ts` reads the `-p` flag and the prompt from the command line,
and throws when either is missing.

Local values live in `.env`. Bun loads it from the current folder.
`.env` is gitignored. `.env.example` lists the keys. Empty values for
`OPENROUTER_BASE_URL` and `OPENROUTER_MODEL` fall back to the defaults in
`app/config.ts`.

## Skills

Skills are discovered once at startup by `app/skills/load_skills.ts` with
`Bun.Glob`. The pattern `.claude/skills/*/SKILL.md` is relative to the working
directory, one level deep, and follows symlinked folders. A file counts as a
skill only when it starts with a `---` front-matter block that
`Bun.YAML.parse` accepts and that has non-empty string `name` and `description`
fields. A missing directory yields no skills. A broken skill file throws an
error naming its folder; `app/skills/load_skills.ts` catches it per file, writes
it to stderr, and keeps reading the rest. Good skills still load.

`app/skills/load_skills_prompt.ts` joins the skills as
`- <name> (<path>): <description>` bullets under a
`You have access to the following skills:` heading, and returns
`null` when there is nothing to add. `app/main.ts` adds that text as one `system`
message before the user prompt. When no skill loads, no system message is added.

Each `Skill` keeps the `SKILL.md` path it was read from, so a later stage can
read the body again without rebuilding the path from the name. The catalog
carries names, descriptions, and paths only. There is no tool to load a skill
body yet.

## Error messages

`app/helpers/throw_with_prefix.ts` and `app/helpers/log_with_prefix.ts` build
every runtime error message. The shape is `<context>: <message>`. Tools use
`tools.<tool name>`, for example `tools.read_file: expected { path: string }`.
Skills use `skills.<skill folder>`, for example `skills.bad: no front-matter`.
A failure outside one skill, such as the glob itself, uses `skills`.
`app/types.ts` defines `ToolPrefix`, `SkillPrefix`, `ThrowPrefix`, and `LogPrefix`.
`ThrowPrefix` is the two specific forms, and `LogPrefix` adds the plain `skills`
context that only the logger uses. A typo in any prefix fails the type check.

Tool failures go back to the model as tool message text, so the loop continues.
Skill failures are caught per file in `app/skills/load_skills.ts` and printed to
stderr, so the rest of the skills keep loading. A failure of `loadSkills` itself
is caught in `app/skills/load_skills_prompt.ts` and the agent starts without
skills.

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
