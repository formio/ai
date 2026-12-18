## Context

The workspace has two packages: `packages/mcp-server/` (`@formio/mcp`) and `packages/skill-tests/` (`@formio/skill-tests`). The server path is named in about 150 tracked files, almost all as the literal `packages/mcp-server`; no code builds the path from separate `mcp-server` segments. The plugin's vendored server (`plugins/formio-ai/server/`) carries the path in a generated comment written by `pnpm sync:pins`.

## Goals / Non-Goals

**Goals:**
- The server's directory is `packages/mcp/`, named for `@formio/mcp`.
- One rule covers every workspace package, held by a test.
- Nothing published changes other than `repository.directory` and the generated header.

**Non-Goals:**
- Renaming `@formio/mcp`, the Docker image, the MCP Registry name or the `formio-mcp` client config key.

## Decisions

- **Directory equals the unscoped package name.** Matches the `plugins/<plugin-name>/` rule and needs no table: `@formio/mcp` → `packages/mcp/`, `@formio/skill-tests` → `packages/skill-tests/`.
- **`git mv` in its own commit**, then one commit pointing references at the new path, as in `restructure-plugin-layout`.
- **Literal rewrite.** Every reference is the literal `packages/mcp-server`, so a scripted substitution outside `openspec/changes/archive/` and `CHANGELOG.md` files covers it; the diff is read in full.
- **Regenerate, don't hand-edit, generated files.** The lockfile comes from `pnpm install` and the vendored server from `pnpm sync:pins` / `pnpm sync:plugin-server`.

## Risks / Trade-offs

- [Docker image build uses a moved Dockerfile] → the release workflow's `file:` and the Dockerfile's own `COPY` paths are rewritten together; build the image locally to prove it.
- [MCP Registry reads `subfolder`] → it is metadata for the registry listing only; the package it installs is unchanged.
- [Stacked branch] → lands after #123; rebased if #123 changes.

## Migration Plan

Merge after #123. Contributors rebase open work across the rename; git follows the moved files.

## Open Questions

None.
