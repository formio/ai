# plugin-layout Specification

## Purpose
Where the agent plugins this repository ships live and how they are named: the core library and every extension are sibling directories under `plugins/`, each named for the plugin its manifests declare, and each client's marketplace index sits at the repository root.

## Requirements

### Requirement: Every plugin lives under plugins/, named for its plugin

The repository SHALL hold each agent plugin it ships — the core library and every extension — in its own directory at `plugins/<plugin-name>/`, where `<plugin-name>` equals the `name` declared by that plugin's manifests. The core plugin SHALL be `plugins/formio-ai/`; an extension SHALL be `plugins/formio-ai-<name>/`. Every directory under `plugins/` SHALL be such a plugin. The repository SHALL contain no top-level `plugin/` or `extensions/` directory.

#### Scenario: The core and the UAG extension are siblings

- **WHEN** the directories directly under `plugins/` are listed
- **THEN** they include `formio-ai` and `formio-ai-uag`
- **AND** each holds a `package.json`, a `skills/` directory, and the manifests its client set requires

#### Scenario: A directory's name matches its manifests

- **WHEN** a directory `plugins/<dir>/` is inspected
- **THEN** `.claude-plugin/plugin.json`, `.cursor-plugin/plugin.json` and `plugin.json` each declare `name` equal to `<dir>`
- **AND** a mismatch fails the layout test, naming the directory, the manifest and the declared name

#### Scenario: The old layout is gone

- **WHEN** the repository root is listed
- **THEN** neither `plugin/` nor `extensions/` exists

### Requirement: Each client's marketplace index lives at the repository root

The repository SHALL carry one marketplace index per supported client at that client's conventional location under the repository root: `.claude-plugin/marketplace.json` for Claude Code, `.cursor-plugin/marketplace.json` for Cursor, `.agents/plugins/marketplace.json` for Codex, and `.github/plugin/marketplace.json` for GitHub Copilot (the CLI and VS Code). Every entry whose `source` is a path SHALL resolve to a directory under `plugins/` whose manifests declare the entry's `name`. Every plugin directory under `plugins/` SHALL be listed in the Cursor, Codex and Copilot indexes. Every entry in the Codex index SHALL carry `policy.installation`, `policy.authentication` and `category`, which Codex requires. A client added later SHALL add its index at the root, beside these, rather than inside a plugin directory.

#### Scenario: Claude Code index lists core by path

- **WHEN** `.claude-plugin/marketplace.json` is parsed
- **THEN** the `formio-ai` entry's `source` is `./plugins/formio-ai`
- **AND** the `formio-ai-uag` entry keeps its `npm` source

#### Scenario: Cursor index lists every plugin by path

- **WHEN** `.cursor-plugin/marketplace.json` is parsed
- **THEN** it lists `formio-ai` with source `./plugins/formio-ai` and `formio-ai-uag` with source `./plugins/formio-ai-uag`

#### Scenario: Codex index lists every plugin by path with its policy

- **WHEN** `.agents/plugins/marketplace.json` is parsed
- **THEN** it lists `formio-ai` and `formio-ai-uag`, each with a `local` source whose `path` is `./plugins/<name>`
- **AND** each entry has `policy.installation` `AVAILABLE`, a `policy.authentication` value and a `category`

#### Scenario: Copilot index lists every plugin by path

- **WHEN** `.github/plugin/marketplace.json` is parsed
- **THEN** it has a `name` and an `owner.name`, and lists `formio-ai` with source `./plugins/formio-ai` and `formio-ai-uag` with source `./plugins/formio-ai-uag`

#### Scenario: The Codex index is tracked despite the ignored .agents directory

- **WHEN** `git check-ignore .agents/plugins/marketplace.json` runs
- **THEN** the file is not ignored

#### Scenario: A dangling source fails

- **WHEN** any root marketplace entry names a path source that is not a `plugins/` directory, or whose manifests declare another name
- **THEN** the layout test fails, naming the index file and the entry

### Requirement: Moving the layout changes no shipped identity

The move SHALL NOT change any published name, build output path or skill content: npm packages `@formio/ai` and `@formio/ai-<name>`, plugin names `formio-ai` and `formio-ai-<name>`, `dist/plugin/` and `dist/extensions/<name>/`, the `pnpm build:extension <name>` argument (the extension's short name), the install repository sync, and every file under each plugin's `skills/` SHALL be as they were before the move.

#### Scenario: Built trees are unchanged

- **WHEN** `pnpm build:plugin` and `pnpm build:extension uag` run before and after the move
- **THEN** the file lists and file contents of `dist/plugin/` and `dist/extensions/uag/` are identical, apart from paths recorded inside `package.json` `repository.directory`, `homepage` and `publishConfig.directory`

#### Scenario: Skills are byte-identical

- **WHEN** every file under `plugins/formio-ai/skills/` and `plugins/formio-ai-uag/skills/` is compared with its pre-move counterpart
- **THEN** each is identical

### Requirement: Repository configuration follows the layout

Configuration outside every package that depends on the layout SHALL name the new paths. Turborepo's `globalDependencies` SHALL include `plugins/**` and every root marketplace index, so a cached test that reads one is re-run when it changes. The server image's `.dockerignore` SHALL exclude `plugins` and every client manifest directory at the root, and SHALL name no `plugin` entry.

#### Scenario: Editing a marketplace index invalidates cached tests

- **WHEN** `turbo.json` is read
- **THEN** its `globalDependencies` include `plugins/**`, `.claude-plugin/marketplace.json` and `.cursor-plugin/marketplace.json`

#### Scenario: The server image context leaves the plugins out

- **WHEN** `.dockerignore` is read
- **THEN** it excludes `plugins`, `.claude-plugin` and `.cursor-plugin`, and has no `plugin` entry
