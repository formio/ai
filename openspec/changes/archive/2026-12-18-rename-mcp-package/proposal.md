## Why

`restructure-plugin-layout` named every plugin directory for the plugin it holds (`plugins/formio-ai/`, `plugins/formio-ai-uag/`). The workspace packages do not follow the same rule: the server published as `@formio/mcp` lives at `packages/mcp-server/`, while `@formio/skill-tests` lives at `packages/skill-tests/`. A directory named for its package lets a reader, a script or a test find the package from its name without a lookup table.

## What Changes

- **BREAKING (repository paths)** — `packages/mcp-server/` moves to `packages/mcp/`, with `git mv` so history follows. The npm package name `@formio/mcp`, its version, its bin entries and its published contents are unchanged apart from `repository.directory`.
- A layout test holds the rule for every workspace package: each directory under `packages/` is named for its npm package without the `@formio/` scope, and no `packages/mcp-server/` remains.
- Everything that names the old path is pointed at the new one: build, sync and release scripts, the release workflow (manifest read, Docker build file, Docker Hub overview), `.dockerignore`, `server.json`'s `subfolder`, the lockfile importer, tests, the vendored server's generated version header, and documentation and specs that name the path.
- Patch changesets record the move for `@formio/mcp` (its `repository.directory`) and `@formio/ai` (its vendored server's generated header).

Out of scope: renaming the npm package, the Docker image, the MCP Registry entry name, or the `formio-mcp` server key in client configs.

## Capabilities

### New Capabilities

- `workspace-package-layout`: where workspace packages live and how their directories are named.

### Modified Capabilities

None. Specs that mention `packages/mcp-server/` incidentally are rewritten in place; no requirement's behaviour changes.

## Impact

- Stacked on `restructure-plugin-layout` (PR #123), which touches the same configuration files; this lands after it.
- Open branches and changes that edit files under `packages/mcp-server/` must rebase across the rename. `remove-smithery-publish` names the old path and is rewritten here.
- External links to `github.com/formio/ai/tree/main/packages/mcp-server` stop resolving; the MCP Registry reads `server.json`'s `subfolder` at its next publish.
