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
| `app/build_messages.ts`                   | Turns a prompt and a skill catalog into the first messages.          |
| `app/agent_loop.ts`                       | Sends messages, runs tool calls, prints the final answer.            |
| `app/types.ts`                            | Shared types: `Skill`, `ToolName`, `ToolHandler`, `ToolDefinition`, `ToolPrefix`, `SkillPrefix`, `ThrowPrefix`, `LogPrefix`. |
| `app/helpers/error_message.ts`            | Returns the message of a caught error as text.                       |
| `app/helpers/throw_with_prefix.ts`        | Throws an error with a `<name>: <message>` prefix.                   |
| `app/helpers/log_with_prefix.ts`          | Prints a message with a `<name>: <message>` prefix to stderr.        |
| `app/helpers/resolve_inside_workspace.ts` | Rejects paths outside the workspace root.                            |
| `app/skills/load_skills.ts`               | Reads `.claude/skills/*/SKILL.md` front-matter into `Skill` objects. |
| `app/skills/build_skills_prompt.ts`       | Builds the system prompt text from a catalog, or returns `null`.     |
| `app/skills/invoke_skill.ts`              | Returns a skill body by front-matter name, or `null`.                |
| `app/skills/parse_skill_front_matter.ts`  | Parses a `SKILL.md` into its front matter and skill body.            |
| `app/slash_commands/parse_slash_command.ts` | Reads the leading `/command` and the prompt text after it.        |
| `app/slash_commands/run_slash_command.ts` | Dispatches a parsed command to the resolver that handles it.         |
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
  Main->>Main: readConfig(), readPrompt(), loadSkills()
  Main->>Msgs: buildMessages(prompt, skills)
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
trims surrounding whitespace, and throws when either is missing or the prompt is
empty.

Local values live in `.env`. Bun loads it from the current folder.
`.env` is gitignored. `.env.example` lists the keys. Empty values for
`OPENROUTER_BASE_URL` and `OPENROUTER_MODEL` fall back to the defaults in
`app/config.ts`.

## Skills

Skills are discovered once at startup by `app/skills/load_skills.ts` with
`Bun.Glob`. The pattern `.claude/skills/*/SKILL.md` is relative to the working
directory, one level deep, follows symlinked folders, and sets `dot: true`
because Bun 1.3 skips dot-directories by default. A file counts as a
skill only when it starts with a `---` front-matter block that
`Bun.YAML.parse` accepts and that has non-empty string `name` and `description`
fields. A missing directory yields no skills. A broken skill file throws an
error naming its folder; `app/skills/load_skills.ts` catches it per file, writes
it to stderr, and keeps reading the rest. Good skills still load.

`app/skills/build_skills_prompt.ts` joins the skills as
`- <name> (<path>): <description>` bullets under a
`You have access to the following skills:` heading, and returns
`null` when there is nothing to add. `app/main.ts` loads the catalog once with
`loadSkills()` and passes it to `app/build_messages.ts`, which adds that text as
one `system` message before the user prompt. When no skill loads, no system
message is added.

Each `Skill` keeps the `SKILL.md` path it was read from. `app/main.ts` holds the
catalog once and uses it twice: as the system prompt, and as the lookup table for
slash commands. `app/build_messages.ts` receives it as an argument, so it has no
filesystem dependency.

## Slash commands

`app/slash_commands/parse_slash_command.ts` only tokenises the prompt it is
given. One anchored regex takes everything between the leading `/` and the first
whitespace as `name`, and everything after that whitespace run as `prompt`,
which is empty when the user gave no text. It returns `{ name, prompt }`, or
`null` when the input does not start with `/name`. A tab or newline separates
`name` from `prompt` the same as a space. A slash inside the name is kept, so
`/skill-1/skill-2` is the single name `skill-1/skill-2`, which matches no
skill. `app/build_messages.ts` still checks `startsWith("/")` first, so ordinary
prompts never run the regex.

`app/slash_commands/run_slash_command.ts` dispatches a parsed command by name.
Skills resolve first through `app/skills/invoke_skill.ts`, which matches the
front-matter `name` exactly and reads the body from the stored path at invoke
time. A body is never cached at startup, so an edit during the run is seen. When
no resolver matches, `app/build_messages.ts` sends the raw prompt.

```mermaid
flowchart LR
  P["-p /apple rest"] --> S["parseSlashCommand"]
  S -->|null| R["user message: raw prompt"]
  S -->|"{name, prompt}"| D["runSlashCommand(skills, name)"]
  D --> I["invokeSkill(skills, name)"]
  I -->|body| B["user message: body + prompt"]
  I -->|null| R
```

`app/build_messages.ts` decides whether the prompt is a command. Only
`parseSlashCommand` strips the slash. `invokeSkill` takes a bare name. A new
slash command is one more branch in `runSlashCommand`, after the skill branch, so
a name in both always resolves to the skill.

When a skill resolves, `invokeSkill` substitutes placeholders in the body.
`$ARGUMENTS` becomes all user text after the command name. `$ARGUMENTS[0]`,
`$ARGUMENTS[1]`, and so on become the word at that zero-based position. `$0`,
`$1`, and so on are shorthand for the same positions. A missing word becomes an
empty string. All substitutions happen in one pass, so user text is never
re-substituted. When the body has no placeholder, the user text is appended as a
second paragraph. With no text after the name, the message is the body alone.
Text before the invocation is not part of a command and goes through as the raw
prompt.
## Error messages

`app/helpers/throw_with_prefix.ts` and `app/helpers/log_with_prefix.ts` build
every runtime error message. The shape is `<context>: <message>`. Tools use
`tools.<tool name>`, for example `tools.read_file: expected { file_path: string }`.
Skills use `skills.<skill folder>`, for example `skills.bad: no front-matter`.
A failure outside one skill, such as the glob itself, uses `skills`.
`app/types.ts` defines `ToolPrefix`, `SkillPrefix`, `ThrowPrefix`, and `LogPrefix`.
`ThrowPrefix` is the two specific forms, and `LogPrefix` adds the plain `skills`
context that only the logger uses. A typo in any prefix fails the type check.

Tool failures go back to the model as tool message text, so the loop continues.
Skill failures are caught per file in `app/skills/load_skills.ts` and printed to
stderr, so the rest of the skills keep loading. A failure of the glob itself is
caught in `loadSkills` and the agent starts without skills.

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
