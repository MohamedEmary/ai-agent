# Architecture

This program is a small LLM coding assistant. It sends a prompt to an
OpenAI-compatible API, lets the model call tools, and prints the answer.

## Runtime

- Language: TypeScript, executed directly by Bun. No build step.
- Entry: `bun run dev -- -p "<prompt>"` (or `bun run app/main.ts -p "<prompt>"`).
- Imports are extensionless and use the `@/*` alias mapped to `./app/*` in `tsconfig.json`. Bun resolves `@/foo` to `app/foo.ts`.

## Files

| File                                        | Role                                                                                                                                               |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/main.ts`                               | Entry point. Wires config, skills, messages, `connectLsp`, `loopOptions`, tool factories, subagent runner, and LLM client, then prints the answer. |
| `app/config.ts`                             | Validates env values with Zod and exports shared defaults and `LSP_REQUEST_TIMEOUT_MS`.                                                            |
| `app/read_prompt.ts`                        | Reads the `-p` flag and the prompt from the command line.                                                                                          |
| `app/build_messages.ts`                     | Turns a prompt and a skill catalog into the starting `Message[]`.                                                                                  |
| `app/agent_loop.ts`                         | Sends messages via `LlmClient`, awaits tool calls, appends optional `collectFeedback` output to the last tool result, returns the answer.          |
| `app/llm/types.ts`                          | App-owned LLM port (`LlmClient`) and message/tool contract types.                                                                                  |
| `app/llm/openai_client.ts`                  | `createOpenAIClient`: OpenAI adapter implementing `LlmClient`.                                                                                     |
| `app/lsp/types.ts`                          | App-owned LSP types (`LspClient`, `LspService`, `LspPositionParams`).                                                                              |
| `app/lsp/lsp_client.ts`                     | `connectLspClient`: HTTP transport factory connecting to an external LSP server at `url`.                                                          |
| `app/lsp/connect_lsp.ts`                    | `connectLsp`: connects `connectLspClient(lspUrl)` when set and returns `createLspService` or `undefined`.                                          |
| `app/lsp/schemas.ts`                        | Shared Zod schemas (`NON_NEGATIVE_INT`, `LSP_RANGE_SCHEMA`) used by LSP service and diagnostics tracking.                                          |
| `app/lsp/create_diagnostics_tracker.ts`     | `createDiagnosticsTracker`: polls LSP notifications, tracks cursor and seen diagnostics, diffs and formats `<new-diagnostics>`.                    |
| `app/lsp/create_lsp_service.ts`             | `createLspService`: wraps `LspClient`; resolves document paths, tracks versions, syncs `didOpen`/`didChange`, handles lookups, delegates polling.  |
| `app/lsp/parse_lsp_response.ts`             | `parseLspResponse`: validates an LSP payload with a Zod schema and throws a labeled error on mismatch.                                             |
| `app/types.ts`                              | Cross-cutting prefix types: `ToolPrefix`, `SkillPrefix`, `ThrowPrefix`, `LogPrefix` (including `"lsp"`).                                           |
| `app/helpers/error_message.ts`              | Returns the message of a caught error as text.                                                                                                     |
| `app/helpers/format_zod_error.ts`           | Formats Zod validation issues as a single-line `path: message` string joined with `; `.                                                            |
| `app/helpers/throw_with_prefix.ts`          | Throws an error with a `<name>: <message>` prefix.                                                                                                 |
| `app/helpers/log_with_prefix.ts`            | Prints a message with a `<name>: <message>` prefix to stderr.                                                                                      |
| `app/helpers/resolve_inside_workspace.ts`   | Resolves a path relative to `workspaceRoot` and rejects escapes.                                                                                   |
| `app/helpers/substitute_args.ts`            | Substitutes `$ARGUMENTS`, `$ARGUMENTS[n]`, and `$n` in a body.                                                                                     |
| `app/skills/types.ts`                       | Feature contract types for skills (`SkillContext`, `Skill`).                                                                                       |
| `app/skills/load_skills.ts`                 | Reads `.claude/skills/*/SKILL.md` front-matter (including optional `context: fork`) into `Skill` objects.                                          |
| `app/skills/build_skills_prompt.ts`         | Builds the system prompt text from a catalog with `Skill` instructions, or returns `null`.                                                         |
| `app/skills/find_skill.ts`                  | Finds a `Skill` by exact front-matter `name`, or returns `null`.                                                                                   |
| `app/skills/read_skill_body.ts`             | Reads a `Skill` body with its folder header from `skill.path`, or returns `null`.                                                                  |
| `app/skills/parse_skill_front_matter.ts`    | Parses a `SKILL.md` into its front matter and skill body.                                                                                          |
| `app/slash_commands/types.ts`               | Feature contract types for slash commands (`CommandResolver`).                                                                                     |
| `app/slash_commands/parse_command_line.ts`  | `parseCommandLine`: tokenizes the leading `/name` run and each token's trailing `rest`.                                                            |
| `app/slash_commands/expand_command_line.ts` | `expandCommandLine`: resolves leading tokens, stops at the first miss, and returns substituted bodies (`string[]`) or `null`.                      |
| `app/slash_commands/resolve_command.ts`     | `createCommandResolver`: builds a `CommandResolver` returning `string` or `null` over non-forked skills.                                           |
| `app/tools/types.ts`                        | Tool plugin contract: `RunSubagent`, `Tool` (`execute(args)`), and async `ToolRegistry`.                                                           |
| `app/tools/registry.ts`                     | `createToolRegistry`: validates unique names, builds `ToolSpec` definitions, and awaits `ToolCall` execution safely.                               |
| `app/tools/define_tool.ts`                  | `defineTool`: converts a Zod schema to draft-7 JSON Schema (without `$schema`) and wraps typed execution with `parseArgs`.                         |
| `app/tools/parse_args.ts`                   | Shared Zod argument validator that throws single-line `path: message` errors on mismatch.                                                          |
| `app/tools/tool_sets.ts`                    | Exports `createSharedTools` (`read_file`, `write_file`, `bash`, and optional `LSP`) used by both main and subagent registries.                     |
| `app/tools/builtin/read_file.ts`            | `createReadFileTool`: schema + workspace-scoped UTF-8 reader.                                                                                      |
| `app/tools/builtin/write_file.ts`           | `createWriteFileTool`: schema + workspace-scoped UTF-8 writer, with optional `LspService` sync after saving.                                       |
| `app/tools/builtin/bash.ts`                 | `createBashTool`: schema + workspace-scoped shell runner.                                                                                          |
| `app/tools/builtin/skill.ts`                | `createSkillTool`: schema + skill loader with optional args and forked subagent execution.                                                         |
| `app/tools/builtin/lsp.ts`                  | `createLspTool`: `goToDefinition` and `findReferences` schema (`filePath`, 1-based `line` and `character`) backed by `LspService`.                 |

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
  Main->>Main: readConfig(), readPrompt(), loadSkills(workspaceRoot), createCommandResolver(skills)
  Main->>Msgs: buildMessages(prompt, skills, resolveCommand)
  Msgs-->>Main: messages
  Main->>Main: lsp = await connectLsp(workspaceRoot, config.lspUrl)
  Main->>Main: loopOptions = { maxTurns: config.maxTurns }
  opt lsp is defined
    Main->>Main: loopOptions = { maxTurns: config.maxTurns, collectFeedback: () => lsp.collectDiagnostics() }
  end
  Main->>Main: createOpenAIClient(config), createSharedTools({ workspaceRoot, lsp }), subagentRegistry, runSubagent
  Main->>Main: toolRegistry = createToolRegistry([...sharedTools, createSkillTool(skills, runSubagent)])
  Main->>AgentLoop: runAgentLoop(llmClient, messages, toolRegistry, loopOptions)
  loop up to maxTurns until the model answers without tool calls
    AgentLoop->>LLM: complete(history, toolRegistry.definitions)
    LLM-->>AgentLoop: AssistantMessage
    alt message has toolCalls
      AgentLoop->>Tool: await toolRegistry.execute(toolCall)
      opt Skill tool with context: fork
        Tool->>AgentLoop: await runSubagent(subPrompt) using subagentRegistry and loopOptions
        AgentLoop-->>Tool: subagent answer
      end
      Tool-->>AgentLoop: tool result or error text
      opt options.collectFeedback is set
        AgentLoop->>AgentLoop: await collectFeedback(), append feedback to the last ToolMessage
      end
      AgentLoop->>AgentLoop: append ToolMessages to history
    else no toolCalls
      AgentLoop-->>Main: answer string
      Main->>Shell: console.log(answer)
    end
  end
```

## Configuration

`app/config.ts` exports shared defaults and timeout constants
(`DEFAULT_BASE_URL`, `DEFAULT_MODEL`, `DEFAULT_MAX_TURNS`,
`LSP_REQUEST_TIMEOUT_MS`) and is the only file that reads `process.env`:

- `OPENROUTER_API_KEY`: required.
- `OPENROUTER_BASE_URL`: optional. Must be a valid HTTP(S) URL when set. Defaults to `DEFAULT_BASE_URL` (`https://openrouter.ai/api/v1`).
- `OPENROUTER_MODEL`: optional. Defaults to `DEFAULT_MODEL` (`anthropic/claude-haiku-4.5`).
- `MAX_TURNS`: optional. Defaults to `DEFAULT_MAX_TURNS` (`50`). Non-positive or non-integer values throw a startup error.
- `LSP_URL`: optional. Base URL for an external LSP HTTP transport server. Must be a valid HTTP(S) URL when set.

`app/read_prompt.ts` reads the `-p` flag and the prompt from the command line,
trims surrounding whitespace, and throws when either is missing or the prompt is
empty.

Local values live in `.env`. Bun loads it from the current folder.
`.env` is gitignored. `.env.example` lists the keys. Empty or whitespace-only
values for `OPENROUTER_BASE_URL`, `OPENROUTER_MODEL`, `MAX_TURNS`, and `LSP_URL`
fall back to their defaults (or `undefined` for `LSP_URL`). Invalid values for
`OPENROUTER_BASE_URL`, `MAX_TURNS`, or `LSP_URL` throw a startup error.

## Skills

Skills are discovered once at startup by `app/skills/load_skills.ts` with
`Bun.Glob`. The pattern `.claude/skills/*/SKILL.md` is relative to `workspaceRoot`, one level deep, follows symlinked folders, and sets `dot: true`
so dot-directories are included. A file counts as a
skill only when it starts with a `---` front-matter block that
`Bun.YAML.parse` accepts and that has non-empty string `name` and `description`
fields. An optional `context` field accepts `"fork"`; any other value is ignored so
the skill loads without forking. A missing directory yields no skills. A broken skill file
throws a plain error;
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
folder path when loaded. `app/main.ts` loads the catalog once with `loadSkills(workspaceRoot)`
and passes it to `app/build_messages.ts`, which adds that text as one `system`
message before the user prompt. When no skill loads, no system message is added.

Each `Skill` keeps the `SKILL.md` path it was read from. `app/main.ts` holds the
catalog once and uses it in three places: passed to `app/build_messages.ts` for
the system prompt, bound into `createCommandResolver(skills)` for user-invoked
slash commands, and passed to `createSkillTool(skills, runSubagent)` for
model-invoked `Skill` tool calls. `app/build_messages.ts` receives the catalog
and resolver as arguments, so it has no filesystem dependency.

For model-invoked skills, `app/tools/builtin/skill.ts` exposes the `Skill` tool
with required `name` and optional `args` string parameters (`strict: false`).
It validates a non-empty `name`, looks up the skill in `skills`,
loads the body via `readSkillBody(skill)` (throwing an error for unknown or
unreadable skills), and applies `substituteArgs(body, args ?? "")`. Inline
skills return the substituted body directly.

When a skill sets `context: fork`, `Skill` runs the substituted body as the only
user message (`[{ role: "user", content }]`) in a separate `runAgentLoop` via
its injected `runSubagent`. The subagent uses `subagentRegistry`, which only
contains `sharedTools` (no `Skill` tool), and it receives no system skill
catalog and no triggering user question. `Skill` returns
`Skill <name> ran in a separate context and returned: <answer>`, or
`Skill <name> ran in a separate context and returned no output.` when the
trimmed answer is empty. Rejected promises from `runSubagent` are caught in
`createToolRegistry` and returned as `tools.Skill: <message>`.

## Slash commands

`app/slash_commands/parse_command_line.ts` exports `parseCommandLine(prompt)`, a
pure tokenizer with no skill or filesystem access. While the remaining text
starts with `/`, an anchored regex takes everything between the leading `/` and
the first whitespace as `name` and everything after that whitespace run as
`rest`, returning private `CommandToken[]` (`{ name, rest }`) for the leading command
run (or `[]` when the prompt does not start with `/name`). A tab or newline
separates `name` from `rest` the same as a space. A slash inside a token is
kept, so `/skill-1/skill-2` is the single name `skill-1/skill-2`, which matches
no skill.

`app/slash_commands/expand_command_line.ts` exports
`expandCommandLine(prompt, resolveCommand)`. It walks the tokens from
`parseCommandLine(prompt)` and calls `resolveCommand(name)` for each. Expansion
stops at the first miss (`null`), leaving that token and everything after it in
the shared argument text (`args`, the `rest` of the last resolved token). For
each resolved body, it calls `substituteArgs(body, args)` and returns
`string[]`; when nothing resolves, it returns `null`.

`app/slash_commands/resolve_command.ts` exports `createCommandResolver(skills)`,
which returns a `CommandResolver` (`(name: string) => string | null`).
Currently skills are the only command source. It looks up the skill by exact
front-matter `name`, returns `null` when missing or when `skill.context` is
`"fork"` (so forked skills stop slash-command expansion and stay in `args`),
and otherwise calls `readSkillBody(skill)` in `app/skills/read_skill_body.ts`.
`readSkillBody` reads the trimmed body from `skill.path` at invoke time and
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
  E -->|name| C["resolveCommand(name): null if missing or fork"]
  C -->|skill| I["readSkillBody(skill)"]
  I -->|body or null| E
  E -->|"bodies + shared args"| A["substituteArgs(body, args) per body"]
  A --> B["buildMessages: Message[] (one user message per skill)"]
  E -->|null| R["buildMessages: Message[] (raw prompt)"]
```

`app/build_messages.ts` pushes one `user` message per expanded content (or
`[prompt]` when `expandCommandLine` returns `null`) after any `system`
skill-catalog message and returns `Message[]`. Only `parseCommandLine` strips
the slash; `resolveCommand` takes a bare name, and `readSkillBody` takes a
`Skill`. A new slash command source is appended in `createCommandResolver`
after `readSkillBody`, so a name in both always resolves to the skill.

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
prefixed errors: `throwWithPrefix` is used for prefixed throws (`tools`
in `app/tools/registry.ts`, `agent` in `app/agent_loop.ts`, and `llm` in
`app/llm/openai_client.ts`), while `logWithPrefix` formats skill
warnings/errors (`skills.<skill folder>` and `skills`) at the
`app/skills/load_skills.ts` and `app/skills/read_skill_body.ts` boundaries.
Meanwhile, `app/tools/registry.ts` formats runtime tool call failures (`tools` /
`tools.<tool name>`) as return strings at the tool-execution boundary. The
shape is `<context>: <message>`. Registry-level errors use `tools`, tool
execution failures use `tools.<tool name>` (for example
`tools.read_file: file_path: Invalid input: expected string, received undefined`), and skills use
`skills.<skill folder>` (for example `skills.bad: no front-matter`). A failure
outside one skill, such as the glob itself, uses `skills`. `app/types.ts` defines `ToolPrefix`, `SkillPrefix`, `ThrowPrefix` (`ToolPrefix | "agent" | "llm" | "lsp"`),
and `LogPrefix` (`SkillPrefix | "skills" | "lsp"`), so a typo in any prefix fails the
type check. `app/lsp/create_diagnostics_tracker.ts` logs `lsp: <message>` when
polling or parsing LSP notifications fails, and returns `null` so the loop
continues.

Tool failures go back to the model as tool message text, so the loop continues.
Skill failures are caught per file in `app/skills/load_skills.ts` and printed to
stderr, so the rest of the skills keep loading. A failure of the glob itself is
caught in `loadSkills` and the agent starts without skills.

## Tool design

`app/tools/types.ts` holds the `RunSubagent` type, the `Tool` plugin interface
(`name`, `description`, `parameters`, optional `strict`, and `execute(args)`
returning `string | Promise<string>`), and `ToolRegistry` (whose `execute`
returns `Promise<string>`).

Each tool lives in one self-contained module under `app/tools/builtin/` with its
Zod schema (`z.object(...)`) and `defineTool` factory co-located
(`createReadFileTool`, `createWriteFileTool`, `createBashTool`,
`createSkillTool`, and `createLspTool`). Each factory receives only the
dependencies it needs and normalizes them once at creation.
`defineTool` converts the schema with `z.toJSONSchema(schema, { target: "draft-7" })`
(stripping `$schema`) and validates incoming arguments with `parseArgs(args, schema)`
before calling `execute`. On mismatch, `parseArgs` joins Zod issue messages with
`"; "` as `<path>: <message>` (or `<message>` when the path is empty).

`app/tools/tool_sets.ts` exports `createSharedTools({ workspaceRoot, lsp })`,
which returns `read_file`, `write_file`, `bash`, and (when `lsp` is defined)
`LSP`. Both `subagentRegistry` and `toolRegistry` share those tool instances;
`app/main.ts` adds `createSkillTool(skills, runSubagent)` only to `toolRegistry`.

`app/tools/registry.ts` exports `createToolRegistry(tools)`. It rejects empty
or duplicate tool names at startup, builds `definitions` for the model
(defaulting `strict` to `true`; `Skill` and `LSP` set `strict: false`), and
exposes async `execute(toolCall)`, which handles lookup via `Map`, `JSON.parse`
of arguments, `await tool.execute(args)`, and centralized
`tools.<name>: <message>` error catching.

A new shared tool needs one factory module in `app/tools/builtin/` and one entry
in `createSharedTools`.

## LSP

`app/lsp/lsp_client.ts` holds `connectLspClient` for the HTTP transport (using
`LSP_REQUEST_TIMEOUT_MS` from `app/config.ts`). At startup, `app/main.ts` calls
`await connectLsp(workspaceRoot, config.lspUrl)` (`app/lsp/connect_lsp.ts`).
When `config.lspUrl` is unset (or blank in `.env`), `connectLsp` returns
`undefined`, and `createSharedTools` omits `LSP` from
both `toolRegistry` and `subagentRegistry`. When configured, `connectLsp` calls
`connectLspClient(lspUrl)` and returns
`createLspService(lspClient, workspaceRoot)` (`app/lsp/create_lsp_service.ts`).
`app/main.ts` then passes `loopOptions` (containing `maxTurns: config.maxTurns`,
plus `collectFeedback: () => lsp.collectDiagnostics()` when `lsp` is defined) to
both `runSubagent` and `runAgentLoop`.

`app/tools/builtin/lsp.ts` advertises the `LSP` tool with `operation`
(`"goToDefinition"` or `"findReferences"`), `filePath`, and 1-based `line` and
`character` required. `createLspService` resolves each file through
`resolveDocument(filePath)` (keeping the original `absolutePath` for `uri`, and
computing a canonical `relativePath` via `realpathSync` with a `relative`
fallback) and tracks open document versions in `openVersions` keyed by
`relativePath` (recording or advancing the version only after `notify`
succeeds). Navigation sends `textDocument/didOpen` once per file at version
`1`, then sends `textDocument/definition` or `textDocument/references` (with
`context: { includeDeclaration: true }`) using 0-based UTF-16 coordinates. It
converts returned URIs to paths relative to `workspaceRoot` and `range.start`
back to 1-based coordinates. `goToDefinition` returns
`Defined in <relativePath>:<line>:<character>`. `findReferences` treats `null`
or `[]` as `No references found.`, and otherwise groups every returned location
(keeping multiple entries in the same file separate) as
`Found <N> reference(s) across <M> file(s):` followed by `<relativePath>:` and
indented `Line <line>:<character>` lines.

When `lsp` is defined, `write_file` expands its description to mention syncing
and `<new-diagnostics>` feedback, and awaits
`lsp.syncDocument(absolutePath, content)` after `writeFileSync` succeeds and
before returning its result. `syncDocument` checks `extensionToLanguage` and skips unsupported extensions; for supported
files, it sends `textDocument/didOpen` at version `1` if the file is not yet
open, or `textDocument/didChange` with `version + 1` and the full saved text
in `contentChanges` if it is already open.

Before each follow-up model request, `runAgentLoop` calls
`options.collectFeedback()` (wired to `lsp.collectDiagnostics()`) after all
tool calls in that turn finish, and appends any returned text to the last
`ToolMessage` before pushing the turn's `toolMessages` onto `history`.
`createDiagnosticsTracker` (`app/lsp/create_diagnostics_tracker.ts`) handles polling: `collectDiagnostics()` calls `client.notifications(notificationsCursor, 0)`
(starting at `0`) and always updates `notificationsCursor` with the returned
cursor, even for empty or unrelated batches. It accepts only
`textDocument/publishDiagnostics` notifications with `file://` URIs whose
`version` is absent (`undefined`/`null`) or matches `openVersions.get(relativePath)`.
The latest accepted report for each file in a batch replaces earlier ones
(an empty `diagnostics` array clears `currentFileDiagnostics` for that file).
`diffFileDiagnostics` compares 1-based `${line}:${character}:${message}` keys
against the previous set for each file, suppresses repeats, and formats only new
issues inside `<new-diagnostics>...</new-diagnostics>`. Errors while polling
or parsing the notifications response are logged with `logWithPrefix("lsp", err)`
and return `null`.

## LLM client

`app/llm/types.ts` defines the app-owned LLM port (`LlmClient`) and provider-agnostic
message/tool types (`Message`, `SystemMessage`, `UserMessage`, `AssistantMessage`,
`ToolMessage`, `ToolSpec`, `ToolCall`).

`app/llm/openai_client.ts` exports `createOpenAIClient(config)` (accepting
`readonly` `{ apiKey, baseURL, model }`) returning an
`LlmClient` backed by the `openai` SDK, translating app messages and `ToolSpec`s
to/from OpenAI chat completion payloads. `app/llm/openai_client.ts` is the only
file in the repo that imports `"openai"`.

## Current state

- The agent loop is in place. After each tool call, the result is appended as a
  `tool` message with its `toolCallId`, and the loop repeats until the model
  answers without tool calls and returns the answer to `main.ts`.
- `runAgentLoop` enforces a default `maxTurns` guard of `50`
  (`DEFAULT_MAX_TURNS` in `app/config.ts`, overridable via `MAX_TURNS`)
  and throws `agent: reached max turns (<maxTurns>)` if exceeded.
- Every tool call is answered, including unknown names, unsupported types, and
  handler failures, so the loop always continues. Failures come back as error
  text in the tool message.
- `bash` runs each command in the resolved `workspaceRoot` passed to
  `createBashTool` (`process.cwd()` from `main.ts`) with the shell, without an
  allowlist or confirmation.
