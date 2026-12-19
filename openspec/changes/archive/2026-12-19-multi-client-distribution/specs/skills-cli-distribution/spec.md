## MODIFIED Requirements

### Requirement: Documentation leads with one command that works everywhere

`README.md` SHALL open its quickstart with `npx skills add formio/ai` followed by describing what you want in plain language — the route that works in every skills-capable agent with nothing hosted beyond the GitHub repository. It SHALL state that the MCP server is connected on first use by the `formio-mcp-setup` skill, and SHALL NOT ask the reader to hand-write an MCP configuration file.

Below the quickstart, `README.md` SHALL carry an install matrix with a row per client that has a marketplace (Claude Code, Cursor, GitHub Copilot CLI, VS Code, Codex), stating that a plugin install wires skills and the MCP server together. The matrix SHALL make clear that the two routes are alternatives, not steps: a plugin install needs no `skills add`, and `skills add` needs no plugin.

Each row SHALL name its one-step install command once `pnpm check:clients` resolves that client's install from this repository. Hand verification in a client MAY follow, by a maintainer or a contributor: until every client has had it, the install section SHALL say which installs are verified end to end and SHALL ask readers to report a failing install as an issue.

The `skills` CLI installs skills only — the string `mcp` does not appear anywhere in it. Documentation SHALL NOT imply otherwise.

#### Scenario: Quickstart is two lines and no config file

- **WHEN** the README quickstart is read
- **THEN** it shows `npx skills add formio/ai` and then a plain-language prompt
- **AND** it does not instruct the reader to create `.mcp.json` or any other MCP configuration file by hand

#### Scenario: Matrix covers every client with a marketplace

- **WHEN** the README install matrix is read
- **THEN** it has a row for each of Claude Code, Cursor, GitHub Copilot CLI, VS Code, and Codex
- **AND** each of those clients has an install section below the matrix naming its one-step plugin install
- **AND** the matrix has a row for any other skills-capable agent naming the `skills add` route

#### Scenario: The two routes are presented as alternatives

- **WHEN** the README describes both routes
- **THEN** it states that a plugin install already includes the skills and the MCP server
- **AND** that the `skills add` route relies on `formio-mcp-setup` to connect the server on first use

#### Scenario: Skills-only scope of the CLI is explicit

- **WHEN** the README describes `npx skills add formio/ai`
- **THEN** it states that the command installs skills and does not itself configure any MCP server

#### Scenario: Unverified installs are named and reports invited

- **WHEN** the install section's text before the first client subsection is read
- **THEN** it says which client installs are verified end to end and names `pnpm check:clients`
- **AND** it links the repository's issue tracker for reporting an install that fails
