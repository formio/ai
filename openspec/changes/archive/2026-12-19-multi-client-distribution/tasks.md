## 1. Codex and Copilot marketplace indexes

<!-- depends_on: none -->

### Red

- [x] 1.1 Write failing tests in `plugin-layout.test.ts`: `.agents/plugins/marketplace.json` and `.github/plugin/marketplace.json` exist; each lists every `plugins/` directory by `./plugins/<name>` path; every Codex entry has `policy.installation` `AVAILABLE`, a `policy.authentication` and a `category`; the Copilot index has `name` and `owner.name`; `git check-ignore` does not ignore the Codex index; the dangling-source check covers both new indexes
- [x] 1.2 Write a failing test that every plugin directory appears in the Cursor, Codex and Copilot indexes (the Claude index keeps its `npm` extension entry)

### Green

- [x] 1.3 Read OpenAI's marketplace reference for the `policy.authentication` value for a plugin with no Codex-managed sign-in and the accepted `category` values; record both in design.md's Open Questions as resolved
- [x] 1.4 Add `.agents/plugins/marketplace.json` and `.github/plugin/marketplace.json`, and change `.gitignore` to `**/.agents/*` plus `!/.agents/plugins/`

### Refactor

- [x] 1.5 Review implementation and refactor as needed

## 2. OpenAI listing metadata and Agent Plugins rules

<!-- depends_on: none -->

### Red

- [x] 2.1 Write failing tests in `agent-plugins-conformance.test.ts`, over every plugin directory: `extensions["com.openai"].interface` carries every named field within the documented limits; `logo` and `composerIcon` resolve to square images of at least 48 px inside the plugin; the URLs are `https://`; default prompts name no URL
- [x] 2.2 Write failing tests: every plugin's `name` matches the Agent Plugins name rule; no root `plugin.json` declares `skills` or `mcpServers`; every `SKILL.md` is at `skills/<name>/SKILL.md`; no plugin directory contains `.codex-plugin/plugin.json`, `.github/plugin/plugin.json` or `.plugin/plugin.json`
- [x] 2.3 Write failing build tests: `dist/plugin/plugin.json` and the built extension's `plugin.json` keep the OpenAI block and the images it names

### Green

- [x] 2.4 Confirm the Form.io website, privacy policy and terms of service URLs resolve; write the `extensions["com.openai"]` block into `plugins/formio-ai/plugin.json` and `plugins/formio-ai-uag/plugin.json`
- [x] 2.5 Make the plugin and extension builds carry the block and its images, if they do not already

### Refactor

- [x] 2.6 Review implementation and refactor as needed

## 3. Scripted per-client resolution check

<!-- depends_on: 1, 2 -->

### Red

- [x] 3.1 Write failing unit tests for a pure resolver that, given a client and a repository root, returns each plugin's chosen manifest, skills directory and `formio-mcp` declaration, and reports the client and plugin when any is missing (Claude Code: `.claude-plugin/`; Cursor: `.cursor-plugin/`; Codex and Copilot: the Agent Plugins `plugin.json` plus `mcp.json`)

### Green

- [x] 3.2 Implement the resolver and call it from `scripts/test-plugin.ts` for the source tree and the built `dist/` trees

### Refactor

- [x] 3.3 Review implementation and refactor as needed

## 4. README install steps and client matrix

<!-- depends_on: 1 -->

### Red

- [x] 4.1 Write failing tests: `README.md` has no "coming soon" in its install section; it has install subsections for Claude Code, Cursor, Codex, GitHub Copilot CLI and VS Code; its client matrix has a row per client and a column for `formio-ai` and each `formio-ai-<name>` plugin

### Green

- [x] 4.2 Write each client's install steps and the client-by-plugin matrix, naming the skills-only route for the Codex IDE extension

### Refactor

- [x] 4.3 Review implementation and refactor as needed

## 5. Official-directory runbook

<!-- depends_on: 2 -->

### Red

- [x] 5.1 Write failing tests: `CONTRIBUTING.md` has a "Listing in official directories" section with subsections for the Claude plugin directory, the Cursor marketplace, the OpenAI plugin directory and `github/awesome-copilot`; no workflow or script submits to a directory or opens an issue or pull request against one

### Green

- [x] 5.2 Write the runbook: each directory's route, its stated requirements, the listing text, the OpenAI choice between a skills-only and a desktop listing for a local MCP server, and the `awesome-copilot` source pinned to the 40-character SHA of the release commit

### Refactor

- [x] 5.3 Review implementation and refactor as needed

## 6. Verification and release

<!-- depends_on: 3, 4, 5 -->

### Red

- [x] 6.1 Run `pnpm build:plugin`, `pnpm build:extension uag` and `pnpm test:plugin` and confirm the new resolution step fails on a deliberately broken index entry before reverting it

### Green

- [x] 6.2 Publish every client's steps with the README note naming which installs are verified by hand and linking the issue tracker; hand verification in Cursor, Codex CLI, Copilot CLI and VS Code follows the merge, by maintainers or the community
- [x] 6.3 Add a changeset for `@formio/ai` and `@formio/ai-uag`; update CLAUDE.md's plugin paragraph; run `pnpm test`, `pnpm lint`, `pnpm format:check`, `pnpm check:releases`, `pnpm sync:versions --check` and `openspec validate --strict`

### Refactor

- [x] 6.4 Review implementation and refactor as needed
