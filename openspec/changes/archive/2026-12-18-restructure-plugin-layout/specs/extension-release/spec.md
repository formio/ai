## MODIFIED Requirements

### Requirement: Each extension builds to its own distributable tree

`pnpm build:extension <name>` SHALL copy `plugins/formio-ai-<name>/` to `dist/extensions/<name>/`, excluding `node_modules`, and stamp the version from its `package.json` into all three manifests. `<name>` is the extension's short name, the directory name without its `formio-ai-` prefix. The build SHALL fail when no `plugins/formio-ai-<name>/` exists, when any manifest is missing, when the source manifests' versions disagree with `package.json`, or when an extension manifest declares `mcpServers`.

#### Scenario: Build stamps every manifest

- **WHEN** `pnpm build:extension uag` runs
- **THEN** `dist/extensions/uag/.claude-plugin/plugin.json`, `.cursor-plugin/plugin.json` and `plugin.json` each carry the `version` in `plugins/formio-ai-uag/package.json`

#### Scenario: Missing manifest fails the build

- **WHEN** `plugins/formio-ai-uag/.cursor-plugin/plugin.json` is absent
- **THEN** the build fails, naming it

#### Scenario: Unknown extension fails the build

- **WHEN** `pnpm build:extension nope` runs
- **THEN** the build fails, naming `plugins/formio-ai-nope/` as missing
