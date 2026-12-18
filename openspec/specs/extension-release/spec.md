# extension-release Specification

## Purpose
TBD - created by archiving change separate-uag-extension. Update Purpose after archive.

## Requirements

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

### Requirement: Extensions are versioned and published like the core plugin

Every extension package SHALL be a pnpm workspace package versioned by Changesets independently of `@formio/ai`, and the release workflow SHALL publish it to public npm as `@formio/ai-<name>` from its built tree, gated on its build and on `pnpm test`. A change to an extension's skills SHALL require a changeset for that package, enforced by the release-coverage check that already covers `@formio/ai`.

#### Scenario: Extension-only change

- **WHEN** a pull request edits only `plugins/formio-ai-uag/skills/`
- **THEN** the release-coverage check requires a changeset naming `@formio/ai-uag`
- **AND** does not require one for `@formio/ai`

### Requirement: The release syncs each extension to its public install repository

Each extension SHALL name one public GitHub repository as its install source (`formio/uag` for the UAG). After an extension version is published, the release workflow SHALL open or update a pull request on that repository that replaces its `agent-plugin/` directory with the published tree of that version and keeps a root `.claude-plugin/marketplace.json` listing one plugin, `formio-ai-uag`, with `source` `./agent-plugin`. The workflow SHALL NOT push to that repository's default branch directly; its maintainers merge the pull request. The sync SHALL take the tree from the published npm tarball, so the synced files are byte-identical to the published version.

The workflow SHALL decide what to sync from what npm and the install repository hold, not from what the triggering push changed: on every run that publishes, and after a release job that failed (but not one that was cancelled), it SHALL sync every extension whose current version npm lists. The sync SHALL be idempotent: when the install repository's default branch already carries the version it SHALL change nothing, and when its open sync pull request already carries it the sync SHALL neither push nor edit that pull request.

#### Scenario: Release opens a sync pull request

- **WHEN** `@formio/ai-uag` version 1.2.0 is published
- **THEN** a pull request on `formio/uag` replaces `agent-plugin/` with the 1.2.0 tarball's contents
- **AND** `.claude-plugin/marketplace.json` lists `formio-ai-uag` with `source` `./agent-plugin`

#### Scenario: A cancelled run does not lose the sync

- **WHEN** the run that published `@formio/ai-uag` is cancelled by a newer push before its sync job runs
- **THEN** the newer run's sync job opens the pull request for the published version

#### Scenario: A repeat run changes nothing

- **WHEN** the sync runs again with the sync pull request still open and carrying the same version
- **THEN** the sync branch is not pushed and the pull request is not edited

#### Scenario: The install command resolves after merge

- **WHEN** the sync pull request is merged and `npx skills add formio/uag` runs
- **THEN** the skills CLI offers `formio-uag` and no other skill from that repository

### Requirement: The core release and the extension release are independent

Publishing `@formio/ai` SHALL NOT publish or sync any extension, and publishing an extension SHALL NOT publish `@formio/ai`. An extension SHALL state in its README the minimum core version whose contracts it relies on.

#### Scenario: Core-only release

- **WHEN** only `@formio/ai` has pending changesets
- **THEN** no extension is published
- **AND** no sync pull request is opened or changed for an extension whose install repository already carries its version

### Requirement: The core marketplace lists every extension as its own plugin

`.claude-plugin/marketplace.json` in this repository SHALL carry one entry per extension, named `formio-ai-<name>`, whose `source` is `{ "source": "npm", "package": "@formio/ai-<name>", "version": "<MAJOR.MINOR.PATCH>" }` pinned to the extension's current `package.json` version, and whose `dependencies` is `["formio-ai"]`, so a Claude Code install of an extension also installs the core library and its MCP server. `pnpm sync:versions` SHALL be the only writer of the pinned version, and the build SHALL fail when it disagrees with the extension's `package.json`. An extension with no such entry SHALL fail its build and `pnpm sync:versions`, in both its check and its write, because a published extension without one is installable from no marketplace. `pnpm sync:versions` given explicit manifest paths SHALL version each one from the package.json of the plugin it belongs to.

#### Scenario: The UAG entry

- **WHEN** `.claude-plugin/marketplace.json` is parsed
- **THEN** it has an entry `formio-ai-uag` whose `source` is type `npm` with `package` `@formio/ai-uag` and `version` equal to `plugins/formio-ai-uag/package.json`'s
- **AND** its `dependencies` is `["formio-ai"]`

#### Scenario: A missing entry fails the build

- **WHEN** an extension's `package.json` exists and the marketplace has no `npm` entry for its package
- **THEN** `pnpm build:extension <name>` and `pnpm sync:versions --check` fail, naming the package

#### Scenario: Pin drift fails the build

- **WHEN** `plugins/formio-ai-uag/package.json` is bumped without running `pnpm sync:versions`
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

- **WHEN** every `plugins/formio-ai-*/.claude-plugin/plugin.json` is parsed
- **THEN** none has a `dependencies` key
