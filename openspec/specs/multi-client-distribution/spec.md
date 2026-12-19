# multi-client-distribution Specification

## Purpose
Which coding agents install the Form.io plugins from this repository, how each install is checked, and how they are offered elsewhere. Claude Code, Cursor, the Codex CLI, the GitHub Copilot CLI and VS Code each install `formio-ai` and every extension from their own marketplace index at the repository root. `pnpm check:clients` resolves what each client would load. The README gives every client's steps and what each install delivers, and a contributor runbook covers listing in each vendor's official plugin directory, which is done by hand.

## Requirements

### Requirement: Each supported client installs the plugins from this repository

The repository SHALL support a plugin install of `formio-ai` and each extension in Claude Code, Cursor, the Codex CLI, the GitHub Copilot CLI and VS Code, each through that client's own root marketplace index. Every supported client's install SHALL be resolved by the scripted check before release; hand verification in each client MAY follow, by a maintainer or a contributor reporting an issue. A client a plugin install cannot reach SHALL be served by the skills-only route.

#### Scenario: Every supported client has an index

- **WHEN** the repository root is listed
- **THEN** `.claude-plugin/marketplace.json`, `.cursor-plugin/marketplace.json`, `.agents/plugins/marketplace.json` and `.github/plugin/marketplace.json` all exist

#### Scenario: The scripted check resolves each client's install

- **WHEN** the plugin check script runs
- **THEN** for each client it reads that client's marketplace index, resolves each plugin entry to its directory, loads the manifest that client prefers there, and confirms the skills directory and the `formio-mcp` server declaration it would load
- **AND** it fails naming the client and the plugin when any of these is missing

### Requirement: The README states each client's install and what it delivers

`README.md` SHALL give the install steps for every supported client and SHALL NOT contain "coming soon" for any of them. It SHALL carry a client-by-plugin matrix whose rows are the supported clients and whose columns are `formio-ai` and each extension, stating for each cell whether the install delivers the skills, the MCP server, or both, and naming the skills-only route for a client a plugin install cannot reach.

#### Scenario: No placeholder install sections

- **WHEN** `README.md` is read
- **THEN** it does not contain "coming soon" in its install section
- **AND** it has an install subsection for Claude Code, Cursor, Codex, GitHub Copilot CLI and VS Code

#### Scenario: The matrix covers every client and plugin

- **WHEN** the README's client matrix is parsed
- **THEN** it has a row for each supported client and a column for `formio-ai` and for each directory under `plugins/` named `formio-ai-<name>`

### Requirement: Official-directory listings are submitted by hand from a committed runbook

The contributor docs SHALL carry a runbook giving, for each vendor's official plugin directory, its submission route, its stated requirements and the listing text. A maintainer SHALL submit by hand: no workflow or script SHALL submit to a directory, and per-submission status SHALL NOT be committed.

#### Scenario: The runbook covers every directory

- **WHEN** the runbook section of `CONTRIBUTING.md` is read
- **THEN** it has a subsection for the Claude plugin directory, the Cursor marketplace, the OpenAI plugin directory and `github/awesome-copilot`

#### Scenario: No automated submission

- **WHEN** every workflow under `.github/workflows/` and every script under `scripts/` is searched
- **THEN** none calls a directory's submission endpoint or opens a pull request or issue against a directory's repository
