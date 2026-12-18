## MODIFIED Requirements

### Requirement: One plugin directory serves every client

Each plugin directory under `plugins/` SHALL carry all three manifests side by side — `plugin.json` (Agent Plugins), `.cursor-plugin/plugin.json` (Cursor), and `.claude-plugin/plugin.json` (Claude Code) — over a single `skills/` directory, and the core plugin `plugins/formio-ai/` over a single `mcp.json`. Skills SHALL NOT be duplicated per client. Each client detects its own manifest by location, so the presence of the others SHALL be inert. Marketplace indexes SHALL live at the repository root, one per client, and SHALL NOT be placed inside a plugin directory.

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
