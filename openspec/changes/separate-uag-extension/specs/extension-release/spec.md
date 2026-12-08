## ADDED Requirements

### Requirement: Each extension builds to its own distributable tree

`pnpm build:extension <name>` SHALL copy `extensions/<name>/` to `dist/extensions/<name>/`, excluding `node_modules`, and stamp the version from its `package.json` into all three manifests. It SHALL fail when any manifest is missing, when the source manifests' versions disagree with `package.json`, or when an extension manifest declares `mcpServers`.

#### Scenario: Build stamps every manifest

- **WHEN** `pnpm build:extension uag` runs
- **THEN** `dist/extensions/uag/.claude-plugin/plugin.json`, `.cursor-plugin/plugin.json` and `plugin.json` each carry the `version` in `extensions/uag/package.json`

#### Scenario: Missing manifest fails the build

- **WHEN** `extensions/uag/.cursor-plugin/plugin.json` is absent
- **THEN** the build fails, naming it

### Requirement: Extensions are versioned and published like the core plugin

Every extension package SHALL be a pnpm workspace package versioned by Changesets independently of `@formio/ai`, and the release workflow SHALL publish it to public npm as `@formio/ai-<name>` from its built tree, gated on its build and on `pnpm test`. A change to an extension's skills SHALL require a changeset for that package, enforced by the release-coverage check that already covers `@formio/ai`.

#### Scenario: Extension-only change

- **WHEN** a pull request edits only `extensions/uag/skills/`
- **THEN** the release-coverage check requires a changeset naming `@formio/ai-uag`
- **AND** does not require one for `@formio/ai`

### Requirement: The release syncs each extension to its public install repository

Each extension SHALL name one public GitHub repository as its install source (`formio/uag` for the UAG). After an extension version is published, the release workflow SHALL open or update a pull request on that repository that replaces its `agent-plugin/` directory with the published tree of that version and keeps a root `.claude-plugin/marketplace.json` listing one plugin, `formio-ai-uag`, with `source` `./agent-plugin`. The workflow SHALL NOT push to that repository's default branch directly; its maintainers merge the pull request. The sync SHALL take the tree from the published npm tarball, so the synced files are byte-identical to the published version.

#### Scenario: Release opens a sync pull request

- **WHEN** `@formio/ai-uag` version 1.2.0 is published
- **THEN** a pull request on `formio/uag` replaces `agent-plugin/` with the 1.2.0 tarball's contents
- **AND** `.claude-plugin/marketplace.json` lists `formio-ai-uag` with `source` `./agent-plugin`

#### Scenario: The install command resolves after merge

- **WHEN** the sync pull request is merged and `npx skills add formio/uag` runs
- **THEN** the skills CLI offers `formio-uag` and no other skill from that repository

### Requirement: The core release and the extension release are independent

Publishing `@formio/ai` SHALL NOT publish or sync any extension, and publishing an extension SHALL NOT publish `@formio/ai`. An extension SHALL state in its README the minimum core version whose contracts it relies on.

#### Scenario: Core-only release

- **WHEN** only `@formio/ai` has pending changesets
- **THEN** no extension is published and no sync pull request is opened

### Requirement: The core marketplace lists every extension as its own plugin

`.claude-plugin/marketplace.json` in this repository SHALL carry one entry per extension, named `formio-ai-<name>`, whose `source` is `{ "source": "npm", "package": "@formio/ai-<name>", "version": "<MAJOR.MINOR.PATCH>" }` pinned to the extension's current `package.json` version, and whose `dependencies` is `["formio-ai"]`, so a Claude Code install of an extension also installs the core library and its MCP server. `pnpm sync:versions` SHALL be the only writer of the pinned version, and the build SHALL fail when it disagrees with the extension's `package.json`.

#### Scenario: The UAG entry

- **WHEN** `.claude-plugin/marketplace.json` is parsed
- **THEN** it has an entry `formio-ai-uag` whose `source` is type `npm` with `package` `@formio/ai-uag` and `version` equal to `extensions/uag/package.json`'s
- **AND** its `dependencies` is `["formio-ai"]`

#### Scenario: Pin drift fails the build

- **WHEN** `extensions/uag/package.json` is bumped without running `pnpm sync:versions`
- **THEN** `pnpm build:extension uag` fails, naming the marketplace entry

### Requirement: The sync runs with a dedicated token

The sync job SHALL authenticate with the repository secret `EXTENSION_SYNC_TOKEN`, a fine-grained token of the `travist` GitHub account limited to contents and pull-request write on each extension's install repository. The job SHALL read no other secret, and SHALL skip with a warning rather than fail the release when the secret is absent, because the npm publish has already succeeded and the sync can be re-run.

#### Scenario: Token missing

- **WHEN** an extension publishes and `EXTENSION_SYNC_TOKEN` is not set
- **THEN** the sync step logs a warning naming the secret and the release job still succeeds

### Requirement: The install repository's marketplace depends on the core plugin

The root `.claude-plugin/marketplace.json` the sync writes to an extension's install repository SHALL be named `formio-<name>` (`formio-uag`), SHALL declare `"allowCrossMarketplaceDependenciesOn": ["formio"]`, and its single `formio-ai-<name>` entry SHALL declare `"dependencies": [{ "name": "formio-ai", "marketplace": "formio" }]`. Dependencies SHALL be declared in marketplace entries only, never in an extension's `plugin.json`: an entry-level dependency that cannot resolve makes Claude Code refuse the install with a message naming it, while a `plugin.json` one lets the install finish and the plugin fail to load. No dependency SHALL carry a `version` range, because Claude Code resolves a git-backed dependency's range against `<plugin>--v<version>` tags this repository does not create; the extension's README states its minimum core version instead.

#### Scenario: Synced marketplace declares the cross-marketplace dependency

- **WHEN** the sync script writes `formio/uag`'s `.claude-plugin/marketplace.json`
- **THEN** its `name` is `formio-uag`, `allowCrossMarketplaceDependenciesOn` is `["formio"]`, and the `formio-ai-uag` entry's `dependencies` is `[{ "name": "formio-ai", "marketplace": "formio" }]` with no `version`

#### Scenario: No dependency in an extension manifest

- **WHEN** every `extensions/*/.claude-plugin/plugin.json` is parsed
- **THEN** none has a `dependencies` key
