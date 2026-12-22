# Installation instructions for AI agents

This file is for an AI assistant installing the Form.io MCP server on a user's behalf. If you are a human, read [README.md](./README.md) instead.

This repository ships a skill library and an MCP server. They are usually installed together.

## Which route to use

- **The agent you are installing into has a plugin marketplace** (Claude Code, Cursor, GitHub Copilot CLI, VS Code, Codex), or it is Kiro → install the **plugin**, below. It carries the skills *and* the MCP server. Do not then also run the skills installer; the plugin already includes them.
- **Anything else, or you are not sure** → run `npx skills add formio/ai`. That installs the skill library to `.agents/skills/`, which most skills-capable agents read (Claude Code reads the links it also makes in `.claude/skills/`). It installs **skills only** — no MCP configuration — so also follow the *Connect the MCP server* section below, or simply let the bundled `formio-mcp-setup` skill do it on the user's first Form.io request.

## Requirements

Node.js 22.12 or newer, for the MCP server.

## Required configuration

**None.** Do not block the install to collect values, and do not guess them.

The server starts with no configuration at all, lists its tools, and raises an actionable error naming the `project_set` tool the first time a tool actually needs a project. So the correct flow is: install, then let the agent ask which project to use.

Two values exist if the user volunteers them or asks to pin a project:

- **`FORMIO_PROJECT_URL`** — the full URL of the Form.io project, e.g. `https://myproject.form.io`, or `https://your-host/project-name` when self-hosted. The weakest of the three project sources: a committed `formio.json` and the per-directory mapping `project_set` writes both override it, so it pins nothing.
- **`FORMIO_BASE_URL`** — the deployment hosting that project. There is **no default**: it is derived from the project URL — `https://api.form.io` for a project on a `form.io` host, and the parent path for a project addressed as a sub-directory — so leave it unset. The one shape it cannot be derived from is a project URL carrying no path on a customer domain, whose deployment is a sibling sub-domain; set it only if the user names that value, and never guess `https://api.form.io` for a project that is not on a `form.io` host. A value that cannot be this project's deployment is discarded with a note rather than used.

Do **not** set `FORMIO_API_KEY` unless the user explicitly provides one. Authentication defaults to a browser-based portal-login flow triggered on the first authenticated tool call, which is the intended path and requires no stored secret. Never invent an API key value or commit one to a file.

`FORMIO_INSECURE_TLS=1` disables TLS certificate verification. Only set it if the user explicitly asks, for local development against a self-signed certificate. Never enable it otherwise.

## Option A — plugin install

The commands differ per client. In Claude Code they are slash commands the user types, not shell commands:

```
/plugin marketplace add https://github.com/formio/ai.git
/plugin install formio-ai@formio
```

If the first command reports that the source doesn't match, the user already added this marketplace under another spelling: `/plugin marketplace update formio` refreshes it, and the install command then works. From a shell, the same steps are `claude plugin marketplace add …` and `claude plugin install …`.

| Client | Install |
| --- | --- |
| Codex | `codex plugin marketplace add formio/ai`, then `codex plugin add formio-ai@formio` |
| GitHub Copilot CLI | `copilot plugin marketplace add formio/ai`, then `copilot plugin install formio-ai@formio` |
| Cursor, VS Code, Kiro | The client's section of [README.md](./README.md#option-2-agent-plugin-installation). Follow it exactly: Cursor ignores a plugin linked from outside `~/.cursor/plugins/local`. |

The plugin registers its own MCP server, so no config file is needed. Nothing is prompted at install time: the agent asks for a project when one is first needed and records it for that working directory. The client must be reloaded before the server becomes available.

## Option B — standalone MCP server

The server is published as [`@formio/mcp`](https://www.npmjs.com/package/@formio/mcp) and listed in the official MCP Registry as `io.form/formio-mcp`. If the client can install from that registry, prefer it — it needs no hand-written config.

Otherwise write this block into the client's MCP config file, replacing the project URL with the user's:

```json
{
  "mcpServers": {
    "formio-mcp": {
      "command": "npx",
      "args": ["-y", "@formio/mcp@1.1.0"],
      "env": {
        "FORMIO_PROJECT_URL": "https://your-project.form.io"
      }
    }
  }
}
```

Config file locations, and the top-level key each one expects — they are not all the same, so check both columns:

| Client | Path | Top-level key |
| ------ | ---- | ------------- |
| Claude Code | `.mcp.json` in the project root | `mcpServers` |
| Claude Desktop | macOS `~/Library/Application Support/Claude/claude_desktop_config.json`, Windows `%APPDATA%\Claude\claude_desktop_config.json` | `mcpServers` |
| Cursor | `.cursor/mcp.json` (project) or `~/.cursor/mcp.json` (global) | `mcpServers` |
| GitHub Copilot CLI | `.mcp.json` or `.github/mcp.json` (project), or `copilot mcp add formio-mcp -- npx -y @formio/mcp@1.1.0` | `mcpServers` |
| VS Code (Copilot) | `.vscode/mcp.json` | **`servers`** — not `mcpServers` |
| Codex / ChatGPT | `.codex/config.toml` (project) or `~/.codex/config.toml` (global) | TOML `[mcp_servers.formio-mcp]` |
| Kiro | `.kiro/settings/mcp.json` (project) or `~/.kiro/settings/mcp.json` (global) | `mcpServers` |
| Antigravity | `.agents/mcp_config.json` (project) or `~/.gemini/config/mcp_config.json` (global) | `mcpServers` |
| OpenCode | `opencode.json` in the project root | **`mcp.servers`**, with `"type": "local"` and `command` as one list ([example](./README.md#manual-configuration)) |
| Cline | CLI: `~/.cline/data/settings/cline_mcp_settings.json`, or `cline mcp add formio-mcp --yes -- npx -y @formio/mcp@1.1.0`. Editor extension: opened from its MCP Servers panel | `mcpServers` |
| Devin Desktop (formerly Windsurf) | macOS and Linux `~/.config/devin/mcp_config.json`, Windows `%AppData%\devin\mcp_config.json` | `mcpServers` |
| Zed | The Zed settings file | **`context_servers`** |

Merge into the existing object rather than overwriting the file. For VS Code, put the server under `servers`. For Codex, write TOML instead of JSON:

```toml
[mcp_servers.formio-mcp]
command = "npx"
args = ["-y", "@formio/mcp@1.1.0"]
```

There is no universal `.mcp.json`: a root `.mcp.json` is read by Claude Code and the GitHub Copilot CLI, and by few others. Writing one file per client is the reliable approach when you do not know which client the user runs.

## Connect the MCP server

The skills installer never writes MCP configuration — it handles skills only. There is no universal MCP config file either, so either let the `formio-mcp-setup` skill handle it (it covers Claude Code, Cursor, VS Code and Codex: it writes the running client's file, asks for approval, and explains the reload), or write the file for the client you know you are in, using the table above.

Whichever way, the entry is the same command with no environment block required:

```json
{ "command": "npx", "args": ["-y", "@formio/mcp@1.1.0"] }
```

After writing any MCP configuration, tell the user to reload: MCP servers are read at session start, not at tool-call time.

If the user has volunteered a project URL, you can record it before the reload so the first tool call works:

```sh
npx -y @formio/mcp@1.1.0 project set --project-url <url> --cwd <absolute path>
npx -y @formio/mcp@1.1.0 project get --cwd <absolute path>
```

The Base URL is derived from the project URL; add `--base-url <url>` only if `project set` says it cannot be. `project get` prints what the server resolves and which source supplied it. Empty output is not an answer: an `@formio/mcp` too old to have the `project` command ignores these arguments, starts its stdio server, reads end-of-input and exits 0 with no output — a silent no-op that reads as success. Do not invent a URL — if the user has not given one, skip this and let the agent ask when a project is first needed.

## Verifying the install

Call the `server_status` tool — it needs no authentication, confirms the server is reachable, and reports which project the working directory resolves to. Then call `form_list`, which triggers the login flow on first use.

If `form_list` fails with a missing-configuration error, nothing is recorded for that working directory yet — the error names the value to ask for and the `project_set` call that records it, so relay it rather than reaching for an environment variable, which any mapping overrides anyway.
