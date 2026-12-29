# AI Agent

A lightweight CLI AI coding assistant built with TypeScript and Bun. It sends a prompt to an OpenAI-compatible API, runs tool calls inside the current workspace, and prints the final answer.

## Features

- OpenAI-compatible and OpenRouter tool-calling loop with a default turn limit (`50`).
- Workspace-scoped `read_file`, `write_file`, and `bash` tools.
- `.claude/skills` discovery and a `Skill` tool with `context: fork` subagent execution.
- Slash-command expansion with `$ARGUMENTS`, `$ARGUMENTS[n]`, and `$n` substitution.
- Optional LSP support (`goToDefinition`, `findReferences`, `write_file` syncing, and diffed `<new-diagnostics>` feedback).

## Requirements

- Bun 1.5 or newer
- An OpenRouter API key

## Usage

```sh
bun install
cp .env.example .env
# Set OPENROUTER_API_KEY in .env
bun run dev -- -p "List the files in this directory"
```

## Environment variables

- `OPENROUTER_API_KEY`: required. API key for the OpenRouter or OpenAI-compatible endpoint.
- `OPENROUTER_BASE_URL`: optional. Defaults to `https://openrouter.ai/api/v1`.
- `OPENROUTER_MODEL`: optional. Defaults to `anthropic/claude-haiku-4.5`.
- `MAX_TURNS`: optional. Defaults to `50`. Must be a positive integer.
- `LSP_URL`: optional. Base URL for an external LSP HTTP transport server.

## Documentation

- [ARCHITECTURE.md](./ARCHITECTURE.md)
- [AGENTS.md](./AGENTS.md)
