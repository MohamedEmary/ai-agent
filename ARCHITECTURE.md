# Architecture

This program is a small LLM coding assistant. It sends a prompt to an
OpenAI-compatible API, lets the model call tools, and prints the answer.

## Runtime

- Language: TypeScript, executed directly by Bun. No build step.
- Entry: `bun run dev -- -p "<prompt>"` (or `bun run app/main.ts -p "<prompt>"`).
- Imports are extensionless and use the `@/*` alias mapped to `./app/*` in `tsconfig.json`. Bun resolves `@/foo` to `app/foo.ts`.

## Files

| File                                        | Role                                                                                                                                  |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `app/main.ts`                               | Entry point. Wires config, skills, messages, tools, and LLM client, then prints the answer.                                           |
| `app/config.ts`                             | Reads the three env values.                                                                                                           |
| `app/read_prompt.ts`                        | Reads the `-p` flag and the prompt from the command line.                                                                             |
| `app/build_messages.ts`                     | Turns a prompt and a skill catalog into initial `Message[]` entries.                                                                  |
| `app/agent_loop.ts`                         | Sends messages via `LlmClient`, runs tool calls, returns the answer.                                                                  |
| `app/llm/types.ts`                          | App-owned LLM port (`LlmClient`) and message/tool contract types.                                                                     |
| `app/llm/openai_client.ts`                  | `createOpenAIClient`: OpenAI adapter implementing `LlmClient`.                                                                        |
| `app/types.ts`                              | Shared types: `Skill`, `CommandToken`, `CommandResolver`, `ToolPrefix`, `SkillPrefix`, `ThrowPrefix`, `LogPrefix`.                    |
| `app/helpers/error_message.ts`              | Returns the message of a caught error as text.                                                                                        |
| `app/helpers/throw_with_prefix.ts`          | Throws an error with a `<name>: <message>` prefix.                                                                                    |
| `app/helpers/log_with_prefix.ts`            | Prints a message with a `<name>: <message>` prefix to stderr.                                                                         |
| `app/helpers/resolve_inside_workspace.ts`   | Resolves a path relative to `workspaceRoot` and rejects escapes.                                                                      |
| `app/helpers/substitute_args.ts`            | Substitutes `$ARGUMENTS`, `$ARGUMENTS[n]`, and `$n` in a body.                                                                        |
| `app/skills/load_skills.ts`                 | Reads `.claude/skills/*/SKILL.md` front-matter into `Skill` objects.                                                                  |
| `app/skills/build_skills_prompt.ts`         | Builds the system prompt text from a catalog with `Skill` instructions, or returns `null`.                                            |
| `app/skills/read_skill_body.ts`             | Reads a skill's body with its folder header by name, or returns `null`.                                                               |
| `app/skills/parse_skill_front_matter.ts`    | Parses a `SKILL.md` into its front matter and skill body.                                                                             |
| `app/slash_commands/parse_command_line.ts`  | `parseCommandLine`: tokenizes the leading `/name` run and each token's trailing `rest`.                                               |
| `app/slash_commands/expand_command_line.ts` | `expandCommandLine`: resolves leading tokens until first miss and substitutes shared args.                                            |
| `app/slash_commands/resolve_command.ts`     | `createCommandResolver`: builds a `CommandResolver` over skills.                                                                      |
| `app/tools/types.ts`                        | Tool plugin contract: `Tool`, `ToolContext` (`workspaceRoot`, `skills`), `ToolParameters`, `ToolRegistry` over `ToolSpec`/`ToolCall`. |
| `app/tools/registry.ts`                     | `createToolRegistry`: builds `ToolSpec` definitions and runs `ToolCall`s safely.                                                      |
| `app/tools/parse_string_args.ts`            | Shared required/optional string-argument validator for tool plugins.                                                                  |
| `app/tools/builtin_tools.ts`                | Lists all built-in tool plugins (`read_file`, `write_file`, `bash`, `Skill`).                                                         |
| `app/tools/builtin/read_file.ts`            | `read_file` plugin: schema + workspace-scoped UTF-8 reader.                                                                           |
| `app/tools/builtin/write_file.ts`           | `write_file` plugin: schema + workspace-scoped UTF-8 writer.                                                                          |
| `app/tools/builtin/bash.ts`                 | `bash` plugin: schema + workspace-scoped shell runner.                                                                                |
| `app/tools/builtin/skill.ts`                | `Skill` plugin: schema + model-invoked skill loader with optional args.                                                               |

## Request flow

```mermaid
sequenceDiagram
  participant Shell
  participant Main as app/main.ts
  participant Msgs as app/build_messages.ts
  participant AgentLoop as Agent Loop
  participant LLM as app/llm/openai_client.ts
  participant Tool as app/tools/

  Shell->>Main: -p <prompt>
  Main->>Main: readConfig(), readPrompt(), loadSkills(), createCommandResolver(skills), createToolRegistry(builtinTools, { workspaceRoot, skills }), createOpenAIClient(config)
  Main->>Msgs: buildMessages(prompt, skills, resolveCommand)
  Msgs-->>Main: system + user messages
  Main->>AgentLoop: runAgentLoop(llmClient, messages, toolRegistry)
  loop up to maxTurns until the model answers without tool calls
    AgentLoop->>LLM: complete(history, toolRegistry.definitions)
    LLM-->>AgentLoop: AssistantMessage
    alt message has toolCalls
      AgentLoop->>Tool: toolRegistry.execute(toolCall)
      Tool-->>AgentLoop: tool result or error text
      AgentLoop->>AgentLoop: append ToolMessage to history
    else no toolCalls
      AgentLoop-->>Main: answer string
      Main->>Shell: console.log(answer)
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
fields. A missing directory yields no skills. A broken skill file throws a plain error;
`app/skills/load_skills.ts` catches it per file, logs it to stderr with its
`skills.<folder>` prefix via `logWithPrefix`, and keeps reading the rest. Good
skills still load.

`app/skills/build_skills_prompt.ts` joins the skills as
`- <name>: <description>` bullets under a
`You have access to the following skills:` heading, appends an instruction
telling the model to call the `Skill` tool with a matching skill's name and
follow the returned instructions, and returns `null` when there is nothing to
add. Paths are omitted from the catalog bullets so the model invokes `Skill`
rather than reading `SKILL.md` directly; `readSkillBody` supplies the skill's
folder path when loaded. `app/main.ts` loads the catalog once with `loadSkills()`
and passes it to `app/build_messages.ts`, which adds that text as one `system`
message before the user prompt. When no skill loads, no system message is added.

Each `Skill` keeps the `SKILL.md` path it was read from. `app/main.ts` holds the
catalog once and uses it in three places: passed to `app/build_messages.ts` for
the system prompt, bound into `createCommandResolver(skills)` for user-invoked
slash commands, and passed in `ToolContext` to `createToolRegistry` for
model-invoked `Skill` tool calls. `app/build_messages.ts` receives the catalog
and resolver as arguments, so it has no filesystem dependency.

For model-invoked skills, `app/tools/builtin/skill.ts` exposes the `Skill` tool
with required `name` and optional `args` string parameters (`strict: false`).
It validates a non-empty `name`, loads the body from `ctx.skills` via
`readSkillBody` (returning an error for unknown or unreadable skills), and
applies `substituteArgs(body, args ?? "")`.

## Slash commands

`app/slash_commands/parse_command_line.ts` exports `parseCommandLine(prompt)`, a
pure tokenizer with no skill or filesystem access. While the remaining text
starts with `/`, an anchored regex takes everything between the leading `/` and
the first whitespace as `name` and everything after that whitespace run as
`rest`, returning `CommandToken[]` (`{ name, rest }`) for the leading command
run (or `[]` when the prompt does not start with `/name`). A tab or newline
separates `name` from `rest` the same as a space. A slash inside a token is
kept, so `/skill-1/skill-2` is the single name `skill-1/skill-2`, which matches
no skill.

`app/slash_commands/expand_command_line.ts` exports
`expandCommandLine(prompt, resolveCommand)`. It walks the tokens from
`parseCommandLine(prompt)` and calls `resolveCommand(name)` for each. Expansion
stops at the first miss (`null`), leaving that token and everything after it in
the shared argument text (`args`, the `rest` of the last resolved token). When
at least one command resolves, it calls `substituteArgs(body, args)` for each
resolved body and returns `string[]`; when nothing resolves, it returns `null`.

`app/slash_commands/resolve_command.ts` exports `createCommandResolver(skills)`,
which returns a `CommandResolver` (`(name: string) => string | null`). Currently
skills are the only command source, resolved through
`app/skills/read_skill_body.ts`. `readSkillBody` matches the front-matter `name`
exactly, reads the trimmed body from the stored path at invoke time, and
prepends `Skill: <name> (located at <folder>)` with a note that paths in the
instructions are relative to that folder so bundled scripts and files resolve
from the workspace root. It logs `skills.<skill folder>: <message>` if the file
cannot be read, lacks front-matter, or has an empty body. A body is never cached
at startup, so an edit during the run is seen. When `expandCommandLine` returns
`null`, `app/build_messages.ts` falls back to sending the raw prompt.

```mermaid
flowchart LR
  P["-p prompt"] --> L["parseCommandLine(prompt)"]
  L --> E["expandCommandLine: walk leading tokens, stop at first miss"]
  E -->|name| C["resolveCommand(name)"]
  C --> I["readSkillBody(skills, name)"]
  I -->|body or null| E
  E -->|"resolved bodies + shared args"| A["substituteArgs(body, args) per body"]
  A --> B["buildMessages: one user message per expanded skill"]
  E -->|null| R["buildMessages: single user message with raw prompt"]
```

`app/build_messages.ts` calls `expandCommandLine(prompt, resolveCommand) ?? [prompt]`
and pushes one `user` message per returned string after any `system` skill-catalog
message. Only `parseCommandLine` strips the slash; `resolveCommand` and
`readSkillBody` take a bare name. A new slash command source is appended in
`createCommandResolver` after `readSkillBody`, so a name in both always resolves
to the skill.

When commands resolve, `expandCommandLine` calls `substituteArgs` in
`app/helpers/substitute_args.ts` to replace placeholders in each body using the
shared `args`. `$ARGUMENTS` becomes all user text after the last resolved
command name. `$ARGUMENTS[0]`, `$ARGUMENTS[1]`, and so on become the word at
that zero-based position. `$0`, `$1`, and so on are shorthand for the same
positions. A missing word becomes an empty string. All substitutions happen in
one pass, so user text is never re-substituted. When a body has no placeholder,
the shared `args` text is appended as a second paragraph. With no text after the
resolved commands, each message is the body alone. Leading whitespace or text
before the invocation is not part of a command run and goes through as the raw
prompt.

## Error messages

`app/helpers/throw_with_prefix.ts` and `app/helpers/log_with_prefix.ts` format
prefixed errors: `throwWithPrefix` is used for prefixed startup throws (`tools`
in `app/tools/registry.ts`), while `logWithPrefix` formats skill
warnings/errors (`skills.<skill folder>` and `skills`) at the
`app/skills/load_skills.ts` and `app/skills/read_skill_body.ts` boundaries.
Meanwhile, `app/tools/registry.ts` formats runtime tool call failures (`tools` /
`tools.<tool name>`) as return strings at the tool-execution boundary. The
shape is `<context>: <message>`. Registry-level errors use `tools`, tool
execution failures use `tools.<tool name>` (for example
`tools.read_file: expected { file_path: string }`), and skills use
`skills.<skill folder>` (for example `skills.bad: no front-matter`). A failure
outside one skill, such as the glob itself, uses `skills`. `app/types.ts`
defines `ToolPrefix`, `SkillPrefix`, `ThrowPrefix` (`ToolPrefix | SkillPrefix`),
and `LogPrefix` (`ThrowPrefix | "skills"`), so a typo in any prefix fails the
type check.

Tool failures go back to the model as tool message text, so the loop continues.
Skill failures are caught per file in `app/skills/load_skills.ts` and printed to
stderr, so the rest of the skills keep loading. A failure of the glob itself is
caught in `loadSkills` and the agent starts without skills.

## Tool design

`app/tools/types.ts` holds the `Tool` plugin interface (`name`, `description`,
`parameters`, optional `strict`, and `execute(args, ctx)`), `ToolContext`
(`{ workspaceRoot, skills }`), and `ToolRegistry`.

Each tool lives in one self-contained module under `app/tools/builtin/` with its
JSON schema, argument validation (`parseStringArgs`), and execution logic
co-located. `parseStringArgs(args, requiredKeys, optionalKeys?)` validates
required string keys and optional string keys (omitting `undefined`/`null`
optionals and formatting `expected { ..., key?: string }` on mismatch).
`app/tools/builtin_tools.ts` exports the `builtinTools` list (`read_file`,
`write_file`, `bash`, and `Skill`).

`app/tools/registry.ts` exports `createToolRegistry(tools, context)`. It
freezes a normalized `ToolContext` (resolving `workspaceRoot` and freezing a
shallow copy of `skills`), rejects duplicate tool names at startup, builds
`definitions` for the model (defaulting `strict` to `true`; `Skill` sets
`strict: false` for its optional `args` parameter), and exposes
`execute(toolCall)`, which handles lookup via `Map`, `JSON.parse` of arguments,
and centralized `tools.<name>: <message>` error catching.

A new tool needs one plugin file in `app/tools/builtin/` and one entry in
`builtinTools`.

## LLM client

`app/llm/types.ts` defines the app-owned LLM port (`LlmClient`) and provider-agnostic
message/tool types (`Message`, `SystemMessage`, `UserMessage`, `AssistantMessage`,
`ToolMessage`, `ToolSpec`, `ToolCall`).

`app/llm/openai_client.ts` exports `createOpenAIClient(config)` returning an
`LlmClient` backed by the `openai` SDK, translating app messages and `ToolSpec`s
to/from OpenAI chat completion payloads. `app/llm/openai_client.ts` is the only
file in the repo that imports `"openai"`.

## Current state

- The agent loop is in place. After each tool call, the result is appended as a
  `tool` message with its `toolCallId`, and the loop repeats until the model
  answers without tool calls and returns the answer to `main.ts`.
- `runAgentLoop` enforces a default `maxTurns` guard of `50` (`DEFAULT_MAX_TURNS`)
  and throws `agent: reached max turns (<maxTurns>)` if exceeded.
- Every tool call is answered, including unknown names, unsupported types, and
  handler failures, so the loop always continues. Failures come back as error
  text in the tool message.
- `bash` runs each command in `ToolContext.workspaceRoot` (`process.cwd()` from
  `main.ts`) with the shell, without an allowlist or confirmation.
