## MODIFIED Requirements

### Requirement: One plugin directory serves every client

Each plugin directory under `plugins/` SHALL carry all three manifests side by side — `plugin.json` (Agent Plugins), `.cursor-plugin/plugin.json` (Cursor), and `.claude-plugin/plugin.json` (Claude Code) — over a single `skills/` directory, and the core plugin `plugins/formio-ai/` over a single `mcp.json`. Codex and GitHub Copilot (the CLI and VS Code) SHALL be served by the Agent Plugins `plugin.json`, which both prefer over their own vendor manifests, so no `.codex-plugin/`, `.github/plugin/` or `.plugin/` manifest SHALL be added inside a plugin directory. Skills SHALL NOT be duplicated per client. Each client detects its own manifest by location, so the presence of the others SHALL be inert. Marketplace indexes SHALL live at the repository root, one per client, and SHALL NOT be placed inside a plugin directory.

#### Scenario: All three manifests present in source and build output

- **WHEN** `pnpm build:plugin` has run
- **THEN** `dist/plugin/plugin.json`, `dist/plugin/.cursor-plugin/plugin.json`, and `dist/plugin/.claude-plugin/plugin.json` all exist
- **AND** `dist/plugin/mcp.json` exists
- **AND** exactly one `dist/plugin/skills/` tree exists

#### Scenario: Manifests agree on identity

- **WHEN** the three manifests of any plugin directory are parsed
- **THEN** each declares the same `name` and the same `version`

#### Scenario: No marketplace index inside a plugin

- **WHEN** every file under `plugins/` is listed
- **THEN** none is named `marketplace.json`

#### Scenario: No vendor manifest the root manifest already serves

- **WHEN** every plugin directory under `plugins/` is listed
- **THEN** none contains `.codex-plugin/plugin.json`, `.github/plugin/plugin.json` or `.plugin/plugin.json`

## ADDED Requirements

### Requirement: The Agent Plugins manifest carries the OpenAI listing metadata

Each plugin's root `plugin.json` SHALL carry the listing metadata Codex and the OpenAI plugin directory read, under `extensions["com.openai"].interface` and within the limits OpenAI documents. That object SHALL be the only place it is written, since Codex then ignores any `.codex-plugin/plugin.json`. A default prompt SHALL ask for a task the plugin's skills route and SHALL NOT name a URL, a project or a credential.

#### Scenario: The OpenAI block is present in every plugin

- **WHEN** `plugin.json` of every plugin directory under `plugins/` is parsed
- **THEN** `extensions["com.openai"].interface` has `displayName`, `shortDescription`, `longDescription`, `developerName`, `category`, `capabilities`, `defaultPrompt`, `brandColor`, `logo`, `composerIcon`, `websiteURL`, `privacyPolicyURL` and `termsOfServiceURL`
- **AND** each URL is an `https://` URL

#### Scenario: Field limits hold

- **WHEN** each `extensions["com.openai"].interface` is checked against the documented limits
- **THEN** `displayName` and `shortDescription` are at most 30 characters, `longDescription` at most 4,000, `developerName` at most 80, `capabilities` at most 20 entries of at most 120 characters, `defaultPrompt` at most 3 entries of at most 128 characters, and `brandColor` matches `^#[0-9A-Fa-f]{6}$`

#### Scenario: Image paths resolve to square images

- **WHEN** `logo` and `composerIcon` are resolved against the plugin directory
- **THEN** each names an existing PNG file inside it that is square and at least 48 pixels on a side, so the listing ships PNG images only

#### Scenario: The built manifest keeps the block

- **WHEN** `pnpm build:plugin` and `pnpm build:extension uag` have run
- **THEN** `extensions["com.openai"]` in each built `plugin.json` equals the source's, and every image it names is present in the build output

### Requirement: Every plugin meets the Agent Plugins rules its clients enforce

Every plugin directory SHALL meet the Agent Plugins 1.0 rules that Codex and Copilot apply to the root manifest: a conformant `name`, no `skills` or `mcpServers` field in `plugin.json`, every skill exactly one level below `skills/`, and any `mcp.json` at the plugin root.

#### Scenario: Names follow the specification pattern

- **WHEN** the `name` of every plugin's `plugin.json` is checked
- **THEN** it is 1–64 characters of lowercase letters, digits, `-` and `.`, starts and ends with a letter or digit, and contains neither `--` nor `..`

#### Scenario: Component paths are not declared in the root manifest

- **WHEN** every plugin's `plugin.json` is parsed
- **THEN** it has no `skills` and no `mcpServers` key

#### Scenario: Skills are one level deep

- **WHEN** every `SKILL.md` under a plugin's `skills/` is listed
- **THEN** each is at `skills/<name>/SKILL.md`
