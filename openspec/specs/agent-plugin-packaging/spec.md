# agent-plugin-packaging Specification

## Purpose
Defines how the plugin directory is packaged for any coding agent: an Agent Plugins 1.0.0 manifest, a spec-conformant `mcp.json` server declaration, a Cursor manifest that prompts for nothing at install time, and one directory that serves every client.

## Requirements

### Requirement: The plugin directory carries an Agent Plugins 1.0.0 manifest

`plugins/formio-ai/plugin.json` SHALL be a conformant Agent Plugins 1.0.0 manifest declaring `$schema` exactly `https://agent-plugins.org/schemas/1.0.0/plugin.schema.json`, `name` of `formio-ai`, and the optional metadata fields `version`, `description`, `author`, `homepage`, `repository`, `license`, and `keywords`. The `version` SHALL equal the `@formio/ai` package version at build time. No top-level field outside the specification's set SHALL be present except `extensions`.

#### Scenario: Manifest declares the specification schema

- **WHEN** `plugins/formio-ai/plugin.json` is parsed
- **THEN** its `$schema` is `https://agent-plugins.org/schemas/1.0.0/plugin.schema.json`
- **AND** its `name` is `formio-ai`

#### Scenario: Built manifest version tracks the package

- **WHEN** `pnpm build:plugin` runs
- **THEN** `dist/plugin/plugin.json` `version` equals the `version` in `plugins/formio-ai/package.json`

#### Scenario: No unknown top-level fields

- **WHEN** `plugins/formio-ai/plugin.json` keys are compared against the specification set (`$schema`, `name`, `version`, `description`, `author`, `homepage`, `repository`, `license`, `keywords`, `extensions`)
- **THEN** every key is in that set

### Requirement: MCP servers are declared in a spec-conformant mcp.json

`plugins/formio-ai/mcp.json` SHALL declare `$schema` exactly `https://agent-plugins.org/schemas/1.0.0/mcp.schema.json` — the same specification version as `plugin.json` — and an `mcpServers` object with one entry named `formio-mcp` of `type` `stdio`. The entry SHALL launch the published server with `npx -y @formio/mcp@<MAJOR.MINOR.PATCH>` rather than a path into the plugin directory, because a client reading the Agent Plugins layout performs no dependency install from the plugin's lockfile, and SHALL pin the exact `version` in `packages/mcp/package.json` rather than launching the package unpinned or with a range — see the Claude manifest requirement for why an unpinned launch chooses the agent's server at run time and why a shipped manifest takes neither a floor nor a ceiling. Its `env` SHALL NOT reference any placeholder other than `${PLUGIN_ROOT}` or `${PLUGIN_DATA}`, which are the only expansions the specification defines.

#### Scenario: Schema versions agree between the two manifests

- **WHEN** `plugins/formio-ai/plugin.json` and `plugins/formio-ai/mcp.json` are both parsed
- **THEN** the specification version in each `$schema` is the same

#### Scenario: Server launches from npm

- **WHEN** `plugins/formio-ai/mcp.json` is parsed
- **THEN** `mcpServers["formio-mcp"].type` is `stdio`
- **AND** its `command` is `npx` with args containing `-y` and `@formio/mcp@<version>` for the `version` in `packages/mcp/package.json`, never the bare `@formio/mcp`

#### Scenario: No unsupported placeholders

- **WHEN** every string value under `mcpServers` is scanned for `${...}` placeholders
- **THEN** each placeholder found is either `${PLUGIN_ROOT}` or `${PLUGIN_DATA}`

#### Scenario: The declared package is this repository's server

- **WHEN** the npm package named in `plugins/formio-ai/mcp.json` args is compared with the `name` in `packages/mcp/package.json`
- **THEN** they are the same package

#### Scenario: That server starts and lists tools

- **WHEN** the locally built equivalent of the declared server (the vendored `server/stdio.js`, run against dependencies installed from the plugin's lockfile) is executed with no Form.io environment variables set
- **THEN** it answers `tools/list` with the full tool set including `project_set`
- **AND** no test spawns `npx` against the public registry, which would assert the behaviour of the last published version rather than this tree

### Requirement: A Cursor plugin manifest prompts for nothing at install time

`plugins/formio-ai/.cursor-plugin/plugin.json` SHALL declare `name`, `description`, `version`, `author`, `repository`, `license`, `logo`, a `skills` path of `skills`, and an `mcpServers` entry equivalent to `mcp.json`'s.

It SHALL declare no `variables` schema and SHALL pass no `env` block to the server: the manifest prompts for nothing at install time. Every `${VAR}` placeholder used in the manifest SHALL still be declared in `variables` — an invariant Cursor enforces at submission, and one that now holds over two empty sets, so adding a placeholder without declaring it remains a failure.

An install-time prompt for either URL is the wrong scope for both. A Form.io project is one-to-one with the application built against it, so a project answer typed once at install is right for one directory and wrong for every later one. A deployment answer is no better placed: the base URL is derived per project from the project URL's shape when it can be, the environment is the weakest resolution source and so cannot override a committed `formio.json` or a working-directory mapping, and on a self-hosted install a single global silently satisfied the base URL for every project including ones on another deployment. Both values are therefore captured per directory — by `project_set`, or by a committed `formio.json` that travels with the application's own source.

Nothing is required at install time, and an install that configures nothing is a working install rather than a broken one: the server starts with no configuration and raises an actionable error naming `project_set` when a tool needs a project, or naming `project set --base-url` when a base URL cannot be determined.

#### Scenario: Variables and placeholders match exactly

- **WHEN** the set of `${VAR}` placeholders in `plugins/formio-ai/.cursor-plugin/plugin.json` is compared with the keys of its `variables.properties`, treating an absent `variables` as an empty set
- **THEN** the two sets are equal

#### Scenario: The manifest prompts for nothing

- **WHEN** `plugins/formio-ai/.cursor-plugin/plugin.json` is parsed
- **THEN** it declares no `variables` schema
- **AND** its `mcpServers.formio-mcp` entry has no `env` block
- **AND** no `${VAR}` placeholder appears anywhere in the manifest

#### Scenario: Neither URL is prompted for at install time

- **WHEN** the manifest is searched for `FORMIO_PROJECT_URL`, `FORMIO_DEFAULT_PROJECT_URL`, and `FORMIO_BASE_URL`
- **THEN** none appears
- **AND** the project and the deployment are captured per directory instead

#### Scenario: An unconfigured install still works

- **WHEN** a user installs the Cursor plugin and configures nothing
- **THEN** the server starts and serves its full tool list
- **AND** the first project-scoped tool call raises the actionable resolution error rather than failing opaquely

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

### Requirement: A local plugin build launches the vendored server

`pnpm build:plugin:local` SHALL build the plugin and write `dist/plugin-local`, a copy of the built plugin whose every manifest that declares the `formio-mcp` server — `.claude-plugin/plugin.json`, `.cursor-plugin/plugin.json`, and `mcp.json` — launches the vendored `server/stdio.js` by absolute path with `node`, adding `--use-system-ca` when the running Node accepts it, and SHALL install that server's dependencies there from the plugin's lockfile, because Claude Code skips its dependency install for a plugin loaded in place with `--plugin-dir`. The published `dist/plugin` and the `plugins/formio-ai/` sources SHALL be unchanged by it.

#### Scenario: Local manifests launch the vendored server

- **WHEN** `pnpm build:plugin:local` has run
- **THEN** every `formio-mcp` entry in `dist/plugin-local`'s manifests runs `node` with the absolute path of `dist/plugin-local/server/stdio.js`
- **AND** `dist/plugin-local/node_modules` holds the packages `package-lock.json` pins
- **AND** no manifest under `dist/plugin` or `plugins/formio-ai/` changed

#### Scenario: The local server serves the current tool surface

- **WHEN** the local plugin's server is started and lists its tools
- **THEN** it lists every tool the source registers
