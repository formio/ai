# workspace-package-layout Specification

## Purpose
Where the workspace packages live and how they are named: each directory under `packages/` is named for the npm package it holds, without the `@formio/` scope, so the MCP server published as `@formio/mcp` lives at `packages/mcp/`.

## Requirements

### Requirement: Each workspace package is named for its npm package

Every directory under `packages/` SHALL hold a `package.json` whose `name` is `@formio/<directory>`. The MCP server, published as `@formio/mcp`, SHALL live at `packages/mcp/`. The repository SHALL contain no `packages/mcp-server/` directory.

#### Scenario: The server lives at packages/mcp

- **WHEN** `packages/mcp/package.json` is read
- **THEN** its `name` is `@formio/mcp`
- **AND** `packages/mcp-server/` does not exist

#### Scenario: Every package directory matches its package name

- **WHEN** each directory under `packages/` is compared with the `name` in its `package.json`
- **THEN** the name is `@formio/` followed by the directory name

### Requirement: Published metadata names the new path

`@formio/mcp`'s `repository.directory` and `server.json`'s `repository.subfolder` SHALL be `packages/mcp`.

#### Scenario: Metadata points at packages/mcp

- **WHEN** `packages/mcp/package.json` and `server.json` are read
- **THEN** `repository.directory` and `repository.subfolder` are both `packages/mcp`
