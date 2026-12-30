# AGENTS.md

Guide for agents working in this repository. Read [ARCHITECTURE.md](ARCHITECTURE.md) for the file map and request flow.

## Project

- TypeScript executed by Bun 1.5.0 (pinned in `mise.toml`). No build step.
- A lightweight CLI LLM coding assistant with tools, skills, slash commands, and LSP integration.
- Entry point: `app/main.ts`. Run with `bun run dev -- -p "<prompt>"` or `bun run app/main.ts -p "<prompt>"`.
- Internal imports use the `@/*` alias mapped to `./app/*` in `tsconfig.json`, with no `.ts` extension.
- Formatter and linter use Bun's built-in `bun fmt` and `bun lint` (configured in `bunfig.toml`, scripts in `package.json`). No test suite is set up; do not add one unless the task asks.

## Module layout

- Source lives under `app/` in feature folders: `llm/`, `lsp/`, `tools/`, `skills/`, `slash_commands/`, `helpers/`.
- Cross-cutting app types live in `app/types.ts`. Every feature folder owns its public types in `<folder>/types.ts` (`app/llm/types.ts`, `app/lsp/types.ts`, `app/skills/types.ts`, `app/slash_commands/types.ts`, `app/tools/types.ts`). Keep single-use types private in the file that uses them.
- No `index.ts` barrel files. Import the exact file.
- Pure helpers with one exported function live in `app/helpers/`, one function per file. The filename matches the function name in snake_case (`error_message.ts` exports `errorMessage`). Keep single-use helpers private in the file that uses them.
- File names use snake_case, functions and variables camelCase, types PascalCase.

## Architecture patterns

- Ports and adapters. App code depends on app-owned types (`LlmClient`, `Tool`, `CommandResolver`); adapters translate at the boundary. Only `app/llm/openai_client.ts` imports `openai`.
- Tools are plugins built by factory functions. One file per tool in `app/tools/builtin/` holds the `z.object(...)` schema and `defineTool` factory together (`createReadFileTool(workspaceRoot)`, `createSkillTool(skills, runSubagent)`, `createLspTool(lsp)`). Register shared tools in `createSharedTools` in `app/tools/tool_sets.ts`. `createToolRegistry` owns lookup, JSON parsing, and error wrapping. A tool does not parse JSON or catch registry errors.
- Slash commands are a pure pipeline. `parseCommandLine` only tokenizes and does no filesystem access. `expandCommandLine` takes an injected `resolveCommand`; `createCommandResolver` is the single seam for new command sources. Add a source there and leave the parser and expander unchanged.
- Load skills once in `app/main.ts` and pass the catalog as an argument (`buildMessages`, `createCommandResolver`, `createSkillTool`). `readSkillBody` reads the body at call time; do not cache bodies.
- Do not use module-level mutable state or hidden globals. Pass dependencies as arguments to factories and functions.
- Make shared inputs immutable. Mark input arrays and parameter objects `readonly`, and freeze shared arrays once where they are produced (for example `Object.freeze(skills)` in `loadSkills`).

## TypeScript and code style

- Strict mode, ESM, `verbatimModuleSyntax`. Use `import type` for type-only imports.
- Import code under `app/` through `@/...` only. Do not use relative `./` or `../` imports.
- Use `function` declarations for named functions and `const` for values.
- Tool arguments arrive as `unknown`. Define each tool with `defineTool` and a `z.object(...)` schema so JSON Schema generation and `parseArgs(args, schema)` share one definition. Do not add validation, fallbacks, or guards beyond what the boundary needs.
- Type caught errors as `unknown` and format them with `errorMessage(err)`. Avoid `as` casts and `?? {}` chains in normal code; keep casts at validated parsing boundaries.
- Keep the tool schema key `file_path` consistent across tools (except `LSP`, which uses `filePath`). Prefer clear names like `filePath`, `skillName`, `promptWords`, `matchGroup1`.
- Formatting matches `bunfig.toml`: 2-space indent, double quotes, semicolons, no trailing commas.

## Errors and logs

- Error text has one shape: `<context>: <message>`.
  - `tools`: registry-level failures (empty or duplicate names, unsupported tool call type, unknown tool, invalid JSON).
  - `tools.<tool name>`: failures inside one tool.
  - `skills.<skill folder>`: failures while reading one skill.
  - `skills`: failures of the skill scan itself.
  - `lsp`: failures while polling or parsing LSP notifications.
- Prefixes are typed in `app/types.ts` (`ToolPrefix`, `SkillPrefix`, `ThrowPrefix`, `LogPrefix`). Add a new prefix type there instead of passing a raw string.
- Use `throwWithPrefix(prefix, err)` for thrown errors and `logWithPrefix(prefix, err)` for recoverable errors. `throwWithPrefix` takes the prefix first, then the error.
- Choose by recovery. If the app can continue, return an error string to the model or log and continue (broken skill, bad tool call). If startup cannot work, throw (missing API key, bad `-p` flag).
- Only `app/skills/load_skills.ts` knows the `.claude/skills` path. Keep that glob there.

## Docs and dependencies

- Update `ARCHITECTURE.md` when modules, behavior, flows, or conventions change.
- Keep the local `act` commands at the top of `.github/workflows/ci.yml` in sync when CI config changes.
- Do not add dependencies without asking. Use Bun and Node built-ins (`Bun.Glob`, `Bun.YAML`, `node:fs`, `node:path`, `node:child_process`); the runtime dependencies are `openai` (isolated to `app/llm/openai_client.ts`) and `zod` (imported directly at runtime validation boundaries).
- Local env values live in `.env` (gitignored); `.env.example` lists the keys.

## Git workflow

- `main` is protected by a GitHub ruleset. Do not push directly to `main`, force-push, or delete it. Open a pull request for every change.
- Never commit, amend, push, or force-push without explicit user permission.
- Use a bare worktree hub layout: `.bare/` holds the bare git repo, `.git` contains `gitdir: ./.bare`, `main/` holds the default branch, and each ticket uses its own worktree named `<number>-<slug>` (no `#` prefix; match the branch name). Use a short lowercase kebab-case slug derived from the issue's topic (for example `16-convention-drifts`, not the full title like `16-fix-minor-convention-drifts`). Confirm the slug with the user if unsure.
- Keep shared gitignored files and directories at the hub root and symlink them into each worktree: `ln -s ../.env .env && ln -s ../.claude .claude && ln -s ../draft draft`, then run `bun install`. List symlinked directories in `.bare/info/exclude` so git ignores them.
- Link every branch to its GitHub issue with `gh issue develop <number> --name <number>-<slug>`, reusing the exact `<number>-<slug>` worktree name.
- After finishing an item in a GitHub issue, check off its checkbox on the issue once the code is pushed.
- When creating or updating an issue, set `--assignee @me`, appropriate `--label` values, and `--project "ai-agent"` (plus `--milestone` when one exists). Set issue `Type` (`Task`, `Bug`, `Feature`) via GitHub UI or GraphQL (`gh` has no `--type` flag), and link sub-issues or relationships when applicable.
- When creating or updating a pull request, set `--assignee @me` and copy matching `--label` values from the linked issue (plus `--milestone` when one exists). Do not add PRs to `--project "ai-agent"` (linked issues already show the PR badge on the board). Leave `Reviewers` blank unless asked.
- Project `ai-agent` uses `Sync with issue status` with the 5 matching options: `Backlog`, `Todo`, `In Progress`, `In Review`, and `Done`. Do not add custom status options that do not match a native GitHub issue status.
- Format every pull request description with [.github/pull_request_template.md](.github/pull_request_template.md). Include `Closes #<number>` so merging closes the linked issue.
- After a pull request merges (GitHub auto-deletes the remote head branch), remove the local worktree with `git worktree remove <path>`, run `git worktree prune`, and run `git fetch --prune`.
