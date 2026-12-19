## MODIFIED Requirements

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
