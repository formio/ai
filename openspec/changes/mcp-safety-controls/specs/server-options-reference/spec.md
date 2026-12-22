## ADDED Requirements

### Requirement: One table documents every server option

`packages/mcp/README.md` SHALL hold the only table of server options, with the columns Variable, Type, Default and Description, and a row for every `FORMIO_*` variable the server reads. The same section SHALL state once the order a project is resolved in: a committed `formio.json`, then the directory mapping, then the environment.

#### Scenario: The table matches what the server reads

- **WHEN** the `FORMIO_*` names read in `packages/mcp/src/config.ts` are compared with the table's Variable column
- **THEN** the two sets are equal

#### Scenario: The table has the agreed columns

- **WHEN** the table's header is read
- **THEN** its columns are Variable, Type, Default and Description, in that order

### Requirement: No other document repeats the table

`README.md` and `plugins/formio-ai/README.md` SHALL NOT carry a table of `FORMIO_*` variables; each SHALL link to the options section of `packages/mcp/README.md`. The Docker Hub page keeps the few variables a container needs, and SHALL link to the reference for the rest.

#### Scenario: The READMEs link instead of copying

- **WHEN** `README.md` or `plugins/formio-ai/README.md` is read
- **THEN** it has no table row beginning with a `FORMIO_*` variable
- **AND** it links to the options section of `packages/mcp/README.md`

### Requirement: The reference explains how clients gate destructive tools

Beside the table, the reference SHALL name the tools annotated `destructiveHint: true`, and SHALL say, for each client the README supports, how to make that client ask before calling them. It SHALL say that read-only mode and the deny-list are what the server enforces, and that a client's prompt depends on the client's settings.

#### Scenario: The destructive tools are named

- **WHEN** the reference's list of destructive tools is compared with the registered tools annotated `destructiveHint: true`
- **THEN** the two sets are equal

#### Scenario: Every supported client is covered

- **WHEN** the client guidance is read
- **THEN** it has an entry for Claude Code, Cursor, Codex, the GitHub Copilot CLI and VS Code
