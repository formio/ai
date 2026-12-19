## Context

After Phase 1, every plugin lives at `plugins/<name>/` with three manifests — the Agent Plugins 1.0 `plugin.json` (plus `mcp.json` for the core), `.claude-plugin/plugin.json` and `.cursor-plugin/plugin.json` — over one `skills/` tree, and the root carries marketplace indexes for Claude Code and Cursor. Skills sit exactly one level below `skills/` since `nested-sub-skill-layout`.

Agent Plugins 1.0 (published 2026-08 by AWS, Anysphere, Microsoft, OpenAI and Vercel) is now the format Codex and GitHub Copilot prefer:

- **Codex** reads a root `plugin.json` with the Agent Plugins `$schema` first; `.codex-plugin/plugin.json` is a compatibility fallback, ignored entirely when the root manifest carries `extensions["com.openai"]`. Its marketplace index is `.agents/plugins/marketplace.json` (it also reads `.claude-plugin/marketplace.json` as legacy), with a required `policy` and `category` per entry. `codex plugin marketplace add owner/repo` adds it; plugins are installed from `/plugins` in the CLI. The Codex IDE extension does not load plugins.
- **GitHub Copilot** (the CLI and VS Code) gives a root Agent Plugins `plugin.json` precedence over `.github/plugin/plugin.json` and `.claude-plugin/plugin.json`. It looks for a marketplace index at `marketplace.json`, `.plugin/marketplace.json`, `.github/plugin/marketplace.json`, then `.claude-plugin/marketplace.json`. `copilot plugin marketplace add owner/repo` and `copilot plugin install <plugin>@<marketplace>` install from it; VS Code installs from Chat: Open Customizations or from `chat.plugins.marketplaces`.

Constraints carried from earlier work: the core plugin's `mcp.json` launches `npx -y @formio/mcp@<pinned>` because a client reading the Agent Plugins layout performs no dependency install; extensions declare no MCP server and use the core's; the `formio/uag` install repository's marketplace is owned by the extension sync and stays Claude-format. `.gitignore` ignores `.agents/` because `npx skills add` installs into `.agents/skills/` during local development.

## Goals / Non-Goals

**Goals:**

- A plugin install of `formio-ai` and `formio-ai-uag` in Claude Code, Cursor, Codex CLI, Copilot CLI and VS Code, resolved by a scripted check and published in the README with a note naming which installs are verified by hand.
- One source of truth per fact: identity and version in `plugin.json`, the MCP server in `mcp.json`, OpenAI listing metadata in `plugin.json`'s `extensions`.
- A README that tells each client's user exactly how to install, and a runbook a maintainer follows to list the plugins in each official directory.

**Non-Goals:**

- Gemini CLI (`gemini-extension.json`): a follow-up change.
- Submitting to any directory. The maintainer who owns submissions does that by hand; this change ends at "ready to submit".
- A hosted (remote HTTP) Form.io MCP server, which the OpenAI directory's standard MCP review route requires; that is a product decision outside this plan.
- Changing the `formio/uag` install repository's marketplace or the extension sync.
- Any change to the MCP server, the skills, or skill descriptions.

## Decisions

**1. No new per-plugin vendor manifests.** Codex and Copilot both prefer the root Agent Plugins `plugin.json`, which every plugin already has and which `sync:versions` already stamps. Adding `.codex-plugin/plugin.json` and `.github/plugin/plugin.json` (MongoDB's layout, which predates Agent Plugins 1.0) would add two more files per plugin carrying name, version and description, and the Codex one would be ignored outright once the root manifest carries `extensions["com.openai"]`. *Alternative:* mirror MongoDB's per-client manifests — rejected as duplication that the clients no longer read first. A test fails if one is added.

**2. OpenAI listing metadata in `extensions["com.openai"]`.** The Agent Plugins spec reserves `extensions` for vendor data, our manifest test already allows the key, and Codex reads `interface` from there. The limits the OpenAI submission page documents are asserted in tests so a listing does not fail review on length. Default prompts describe tasks (build an app, build a form, embed a form), never a URL or project, matching the skills' rule that the Project URL comes from `project_get`.

**3. Two new root marketplace indexes, every plugin by path.** `.agents/plugins/marketplace.json` for Codex and `.github/plugin/marketplace.json` for Copilot list `formio-ai` and `formio-ai-uag` with `./plugins/<name>` sources, as the Cursor index does. *Alternative:* let both fall back to `.claude-plugin/marketplace.json` — rejected because that index lists the extension with an `npm` source, which the Copilot CLI does not document and Codex reads only as legacy, and because the Codex index needs `policy` and `category` that the Claude index does not carry. A path source also installs the extension at the same commit as the core, which matches how Cursor already installs it.

**4. Codex `policy`.** `installation: "AVAILABLE"`, so the user chooses to install and nothing is installed by default. For `authentication`, the plugin has no Codex-managed sign-in — its login is the Form.io portal login the server opens on the first tool call — so the value is the one Codex documents for a plugin that needs none, read from OpenAI's marketplace reference during apply, falling back to `ON_INSTALL` (the value MongoDB ships) only if no such value exists. Hand verification confirms Codex accepts it.

**5. Un-ignore the root `.agents/plugins/` only.** Git cannot re-include a path whose parent directory is excluded, so `.gitignore` ignores the *contents* of every `.agents/` directory (`**/.agents/*`) and re-includes `/.agents/plugins/` at the root. Local `npx skills add` installs stay untracked at any depth while the Codex index is committed. Do not simplify it back to `.agents/` plus `!.agents/plugins/`, which ignores the index.

**6. A scripted resolution check, not a client emulator.** `pnpm test:plugin` gains a step that, for each client, reads that client's index from the repository root, resolves each entry to its plugin directory, picks the manifest that client prefers there (Agent Plugins `plugin.json` for Codex and Copilot, the vendor directory for Claude Code and Cursor), and checks the skills directory and `formio-mcp` declaration it would load — the core's `mcp.json` or inline `mcpServers`, and none for an extension. It runs against the source tree and the built `dist/` trees. It does not launch any client. Hand verification in each client follows the merge, by a maintainer or a contributor; until it has, the README names which installs are verified end to end and asks for an issue when one fails. This replaces the earlier rule that a row names its command only once verified (`skills-cli-distribution`), which would have held every new client's steps back behind installs nobody here can run yet.

**7. Hand verification follows the merge.** Codex CLI and Copilot CLI are not installed on the authoring machine, and installing them globally is the maintainer's call. The steps are published now; a maintainer or contributor confirms each client later — the skills appear, `formio-mcp` starts, `project_get` answers — and a failure arrives as an issue the README asks for.

**8. The runbook lives in `CONTRIBUTING.md`; status does not.** A new "Listing in official directories" section under "Versioning and releases" gives each directory's route, requirements and listing text. Which submissions are pending stays in the maintainer's untracked notes, as today, because a public repository should not carry a third party's review queue.

## Risks / Trade-offs

- [Codex's documented MCP examples are remote HTTP only; an open Codex issue reports plugin `args` placeholders passed through literally] → our `mcp.json` uses `npx -y @formio/mcp@<version>` with no placeholder and no relative path, so neither behaviour affects it. Hand verification confirms the server starts.
- [The OpenAI directory's standard route excludes local stdio MCP servers] → the runbook documents the two routes it offers a local-MCP plugin (a skills-only listing, whose `formio-mcp-setup` skill connects the server on first use, or the desktop route) and leaves the choice to the submission owner; neither changes the repository.
- [`github/awesome-copilot` accepts only `github` sources pinned to a release tag or SHA, and this repository tags only server releases (`v<version>`)] → the runbook pins the 40-character SHA of the commit the `@formio/ai` release was published from.
- [Vendor formats are young and moving] → each test cites the field rule it enforces, and the runbook says to re-read each directory's requirements before each submission.
- [A second and third marketplace index can drift from the first] → the layout test requires every plugin directory in the Cursor, Codex and Copilot indexes and resolves every path source.

## Migration Plan

Additive. No existing install route changes: Claude Code still reads `.claude-plugin/`, Cursor `.cursor-plugin/`, and the skills-only route is untouched. Rollback is reverting the commit. The changeset bumps `@formio/ai` and `@formio/ai-uag` minor because their shipped `plugin.json` gains the OpenAI block.

## Open Questions

- *Resolved:* the Codex `category`. OpenAI publishes no enumerated list; its examples use `Productivity` and its submission page names `Developer Tools` as a dashboard category. The indexes and manifests use `Developer Tools`; hand verification confirms Codex accepts it.
- *Resolved:* the Codex `policy.authentication` value (Decision 4). OpenAI documents no enumerated values and no value for a plugin without Codex-managed sign-in (its `auth.type: "none"` applies to remote servers in `mcp.json`); `ON_INSTALL`, the only documented value, is used, and hand verification confirms it installs without a sign-in prompt.
- The Form.io privacy policy and terms of service URLs for `privacyPolicyURL` / `termsOfServiceURL`; confirmed to resolve before they are written.
