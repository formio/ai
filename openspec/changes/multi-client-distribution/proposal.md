## Why

Only Claude Code has a documented, verified plugin install today; the README lists Cursor, Codex and Copilot as "Plugin installation coming soon". Codex and GitHub Copilot (CLI and VS Code) now read the vendor-neutral Agent Plugins 1.0 layout — a root `plugin.json` with the Agent Plugins `$schema`, plus `mcp.json` and `skills/` — which `plugins/formio-ai/` already carries. What is missing is a marketplace index each of those clients can add from this repository, the Codex listing metadata, a verified install per client, and the steps for listing in each vendor's official directory. Phase 1 settled the layout these depend on, so this is the next step of the alignment plan (spike gaps G2 and G3; decisions 4 and 5).

## What Changes

- Add a Codex marketplace index at `.agents/plugins/marketplace.json`, listing `formio-ai` and `formio-ai-uag` by path with the `policy` and `category` Codex requires, and un-ignore `.agents/plugins/` (the repository ignores `.agents/` for local skill installs).
- Add a GitHub Copilot marketplace index at `.github/plugin/marketplace.json`, listing both plugins by path. Copilot otherwise falls back to `.claude-plugin/marketplace.json`, whose `npm` source for the extension the Copilot CLI does not document.
- Add the Codex listing metadata to each plugin's root `plugin.json` under `extensions["com.openai"]` (display name, short and long description, developer name, category, capabilities, default prompts, logo, brand colour, website and policy URLs), the place Agent Plugins 1.0 reserves for it. No `.codex-plugin/` or `.github/plugin/plugin.json` manifest is added: both clients prefer the root manifest, and a second copy would be one more file to keep in step.
- Tests: each root marketplace index resolves every path source to a `plugins/` directory of the same name; the Codex index carries `policy` and `category` on every entry; the OpenAI extension block meets the documented field limits; the root `plugin.json` still declares only Agent Plugins fields; the Agent Plugins rules the clients enforce (skills one level deep, `mcp.json` at the root with only the two spec placeholders) hold for every plugin.
- Publish every client's install steps once a scripted check resolves them, say in the README which installs are verified by hand, and ask readers to report one that fails; hand verification in Cursor, Codex CLI, Copilot CLI and VS Code follows, by maintainers or the community. Add a scripted check that loads every client's marketplace index and plugin manifest the way that client resolves it.
- README: replace every "coming soon" with that client's install steps, and add a client-by-plugin matrix stating what each install delivers (skills, MCP server, both).
- Contributor docs: a runbook for listing `formio-ai` (and later each extension) in each vendor's official directory — the Claude plugin directory, the Cursor marketplace, the OpenAI plugin directory, and `github/awesome-copilot` — with the listing text and each directory's requirements. Submissions are made by hand by the maintainer who owns them; nothing is submitted by automation, and per-submission status stays out of the repository.
- Gemini CLI is out of scope here and follows as its own change once these four clients are verified.

## Capabilities

### New Capabilities

- `multi-client-distribution`: the clients the plugins install into, the scripted check of each client's install route, the client-by-plugin matrix in the README, and the official-directory submission runbook.

### Modified Capabilities

- `plugin-layout`: the root marketplace-index requirement names the Codex (`.agents/plugins/marketplace.json`) and Copilot (`.github/plugin/marketplace.json`) indexes beside the Claude Code and Cursor ones.
- `agent-plugin-packaging`: the Agent Plugins manifest carries the OpenAI listing metadata under `extensions["com.openai"]`, and "One plugin directory serves every client" names the clients that read the root manifest.
- `skills-cli-distribution`: a README row names its install command once the scripted check resolves it, rather than only after hand verification; the install section says which installs are verified by hand and invites failure reports.
- `formio-extensions-skill`: the catalog's registry gains Codex and GitHub Copilot install columns, and its Cursor column names the plugin route instead of "not yet live".

## Impact

- New files: `.agents/plugins/marketplace.json`, `.github/plugin/marketplace.json`.
- Changed: `plugins/formio-ai/plugin.json`, `plugins/formio-ai-uag/plugin.json`, `.gitignore`, `README.md`, `CONTRIBUTING.md`, `scripts/test-plugin.ts` (or a sibling script), `packages/mcp/src/__tests__/plugin-manifests.test.ts`, `plugin-layout.test.ts`, and the extension layout test.
- No change to the MCP server or to any skill description or routing prose; the routing eval is not affected. The `formio-extensions` skill's registry table and install step change, and so does `plugins/README.md`.
- Release: a changeset for `@formio/ai` and `@formio/ai-uag` (manifest metadata ships in both packages). The `formio/uag` install repository's marketplace is not changed by this proposal.
- Hand verification in Cursor, Codex CLI, Copilot CLI and VS Code follows the merge, by maintainers or the community.
