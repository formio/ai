## 1. Baseline
<!-- depends_on: none -->

### Red

- [x] 1.1 On the base commit, run `pnpm build:plugin` and save a sha256 listing of `dist/plugin/` and of the packed `@formio/mcp` tarball's contents to `.eval-artifacts/rename-mcp-package/`

### Green

- [x] 1.2 Record `git grep -c packages/mcp-server` outside `openspec/changes/archive/` and `CHANGELOG.md` files, as the list the rewrite must clear

### Refactor

- [x] 1.3 Review implementation and refactor as needed

## 2. Layout test and move
<!-- depends_on: 1 -->

### Red

- [x] 2.1 Write failing test `package-layout.test.ts` (written under `packages/mcp-server/`, moved with it to `packages/mcp/`): `packages/mcp/package.json` names `@formio/mcp`; no `packages/mcp-server/`; every directory under `packages/` holds a `package.json` named `@formio/<directory>`; `repository.directory` and `server.json`'s `repository.subfolder` are `packages/mcp`

### Green

- [x] 2.2 `git mv packages/mcp-server packages/mcp` and commit the rename alone
- [x] 2.3 Rewrite every `packages/mcp-server` literal outside `openspec/changes/archive/` and `CHANGELOG.md` files to `packages/mcp`, and read the whole diff
- [x] 2.4 `pnpm install` (lockfile importer only) and `pnpm sync:pins` / `pnpm sync:plugin-server` to regenerate the vendored server's header

### Refactor

- [x] 2.5 Review implementation and refactor as needed

## 3. Unchanged published surface
<!-- depends_on: 2 -->

### Red

- [x] 3.1 Rebuild and diff against the 1.1 listings: only `repository.directory` and the vendored version header may differ

### Green

- [x] 3.2 Build the server Docker image locally from `packages/mcp/Dockerfile` with the repository root as context
- [x] 3.3 Add patch changesets for `@formio/mcp` and `@formio/ai` noting the move
- [x] 3.4 `pnpm test`, `pnpm lint`, `pnpm format:check`, `pnpm check:releases`, `pnpm sync:versions --check`, `pnpm test:plugin` and `openspec validate rename-mcp-package --strict` pass; `git grep packages/mcp-server` finds only archive and changelog hits

### Refactor

- [x] 3.5 Review implementation and refactor as needed
