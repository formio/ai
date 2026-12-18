## 1. Prerequisites and baseline
<!-- depends_on: none -->

### Red

- [x] 1.1 Confirm `openspec validate restructure-plugin-layout --strict` reports the `skill-extensions` and `extension-release` deltas as unarchivable while `separate-uag-extension` is unarchived

### Green

- [x] 1.2 After PR #120 merges and `separate-uag-extension` task 7.11 is done, archive `separate-uag-extension`; re-run `openspec validate restructure-plugin-layout` and confirm no archive warning remains
- [x] 1.3 On the base commit, take the routing snapshots (`grade.py descriptions --profile core`, `--profile core+uag`, `--profile core-pressure`) into `.eval-artifacts/skill-routing/iteration-base/`
- [x] 1.4 On the base commit, run `pnpm build:plugin` and `pnpm build:extension uag` and save a listing with a per-file sha256 of `dist/plugin/` and `dist/extensions/uag/` to `.eval-artifacts/restructure-plugin-layout/dist-base.txt`
- [x] 1.5 On the base commit, save a sha256 listing of every file under `plugin/skills/` and `extensions/uag/skills/` to `.eval-artifacts/restructure-plugin-layout/skills-base.txt`

### Refactor

- [x] 1.6 Review implementation and refactor as needed

## 2. Layout test
<!-- depends_on: 1 -->

### Red

- [x] 2.1 Write failing test `packages/mcp/src/__tests__/plugin-layout.test.ts`: `plugins/` holds `formio-ai` and `formio-ai-uag`, and every child of `plugins/` has a `package.json`, a `skills/` directory and three manifests whose `name` equals the directory name (failure names directory, manifest and declared name)
- [x] 2.2 Write failing test: neither `plugin/` nor `extensions/` exists at the repository root
- [x] 2.3 Write failing test: `.claude-plugin/marketplace.json` lists `formio-ai` with `source` `./plugins/formio-ai`, and `formio-ai-uag` keeps its `npm` source
- [x] 2.4 Write failing test: `.cursor-plugin/marketplace.json` lists `formio-ai` and `formio-ai-uag` by path under `plugins/`
- [x] 2.5 Write failing test: every path `source` in every root marketplace index resolves to a `plugins/` directory whose manifests declare the entry's `name` (failure names the index and the entry), and no file under `plugins/` is named `marketplace.json`
- [x] 2.6 Point the existing assertions at the new paths in the tests that name them: `skills-cli-distribution` (`source` `./plugins/formio-ai`, no symlink under `plugins/formio-ai/skills/`), `extension-layout.test.ts`, `extension-release.test.ts` (including a new case where `pnpm build:extension nope` fails naming `plugins/formio-ai-nope/`), `plugin-manifests.test.ts`, and the helpers' extension scope (`plugins/formio-ai-uag/skills/formio-uag/SKILL.md`). Confirm they fail

### Green

- [x] 2.7 `git mv plugin plugins/formio-ai` and `git mv extensions/uag plugins/formio-ai-uag`, remove the emptied `extensions/` (moving `extensions/README.md` to `plugins/README.md`), and commit the renames alone with no content edit
- [x] 2.8 Set `.claude-plugin/marketplace.json`'s core `source` to `./plugins/formio-ai`
- [x] 2.9 Add `.cursor-plugin/marketplace.json` (name `formio`, owner, a description in `metadata`, both plugins by path)

### Refactor

- [x] 2.10 Review implementation and refactor as needed

## 3. Validators and eval harnesses find the new roots
<!-- depends_on: 2 -->

### Red

- [x] 3.1 Run `pnpm --filter @formio/skill-tests test` and record every suite that fails on a path; each one is this group's failing test

### Green

- [x] 3.2 `helpers.ts`: `CORE_SKILLS_ROOT` is `plugins/formio-ai/skills`, extension roots are `plugins/formio-ai-*/skills`, and update the comment block
- [x] 3.3 Update every skill-test and MCP-server test that hardcodes `plugin/skills` or `extensions/uag` so it goes through the helpers or a single path constant, not a new literal — Done as a mechanical rewrite of the literals, not a move behind helpers: suites that scan roots go through `helpers.ts` (`skillRoots()`, `extensionDirectories()`, `pluginsRoot`), and a test that reads one named file keeps one path literal
- [x] 3.4 `grade.py`: `core` reads `plugins/formio-ai/skills`, and `core+<name>` reads `plugins/formio-ai-<name>/skills`; update the eval READMEs under `packages/skill-tests/evals/`
- [x] 3.5 Re-take the three routing snapshots and confirm each is byte-identical to its 1.3 counterpart. If one differs, stop and run the full routing eval per its README before continuing

### Refactor

- [x] 3.6 Review implementation and refactor as needed

## 4. Build, sync and release tooling
<!-- depends_on: 2 -->

### Red

- [x] 4.1 Run `pnpm --filter @formio/mcp test` and record every build, sync or release test that fails on a path

### Green

- [x] 4.2 `scripts/extensions.ts`: discover extensions as `plugins/formio-ai-*` directories holding a `package.json`; derive the short name by removing the prefix; `extensionDir(name)` returns `plugins/formio-ai-<name>`; fail naming the missing directory for an unknown name
- [x] 4.3 Re-point `build-plugin.ts`, `build-plugin-local.ts`, `build-mcpb.ts`, `test-plugin.ts`, `sync-manifest-versions.ts`, `sync-server-pin.ts`, `sync-plugin-server.ts`, `sync-login-asset-integrity.ts`, `ensure-plugin-follows-server.ts`, `require-release-coverage.ts` and `sync-extension-repo.ts` at the new source paths. Outputs stay at `dist/plugin/` and `dist/extensions/<name>/`
- [x] 4.4 Make each `package.json` agree with the move: `publishConfig.directory` (`../../dist/plugin` for the core, `../../dist/extensions/uag` for the UAG), `repository.directory`, and the `@formio/ai-uag` `homepage` (`tree/main/plugins/formio-ai-uag#readme`)
- [x] 4.5 `pnpm-workspace.yaml` lists `plugins/*` in place of `plugin` and `extensions/*`; `turbo.json` `globalDependencies` names `plugins/**`; update `.gitignore`, `.prettierignore` and `.gitattributes` patterns; run `pnpm install` and confirm the lockfile changes only in importer paths
- [x] 4.6 `.github/workflows/release.yml`: the extension-sync loop reads `plugins/formio-ai-*/package.json`; update every other path in `ci.yml` and `release.yml`, `paths:` filters included
- [x] 4.7 Re-point the `.claude/skills/` development links at `plugins/formio-ai/skills/<name>` and `plugins/formio-ai-uag/skills/formio-uag`

### Refactor

- [x] 4.8 Review implementation and refactor as needed

## 5. Unchanged shipped surface
<!-- depends_on: 3, 4 -->

### Red

- [x] 5.1 Write failing check: the post-move sha256 listing of `plugins/formio-ai/skills/` and `plugins/formio-ai-uag/skills/` equals `skills-base.txt` (after stripping each listing's root prefix)

### Green

- [x] 5.2 Fix any skill byte that differs (none is expected: the move carries no content edit)
- [x] 5.3 Run `pnpm build:plugin` and `pnpm build:extension uag`; diff the listing against `dist-base.txt`. Only `package.json` path fields may differ
- [x] 5.4 `pnpm test`, `pnpm lint`, `pnpm format:check`, `pnpm check:releases`, `pnpm sync:versions --check` and `pnpm test:plugin` all pass
- [x] 5.5 Add patch changesets for `@formio/ai` and `@formio/ai-uag` that note the repository move and change nothing else
- [x] 5.6 `git grep` the tracked tree for `plugin/`, `./plugin`, `extensions/` and `extensions/<name>` patterns, outside `openspec/changes/archive/` and `CHANGELOG.md` files. Every remaining hit is a deliberate mention, such as a client's own `.claude-plugin/` directory name, and is listed in this change's design or fixed

### Refactor

- [x] 5.7 Review implementation and refactor as needed

## 6. Install verification
<!-- depends_on: 5 -->

### Red

- [x] 6.1 Write down the expected outcome of each check below before running it

### Green

- [x] 6.2 Claude Code: from a local clone, `/plugin marketplace add <clone>` then `/plugin install formio-ai@formio`; the Form.io tools and skills load. `/plugin install formio-ai-uag@formio` installs core alongside. Cursor: add the repository as a plugin marketplace from `.cursor-plugin/marketplace.json`, install `formio-ai`, and confirm skills and the MCP server load. If Cursor rejects the index, record the error, remove the index, and move it to `multi-client-distribution`
- [x] 6.3 `npx skills add <clone>` offers exactly the core top-level skills and no `formio-uag`. In a scratch project installed from the pre-move commit, `npx skills update` moves every skill to the new path — The `--list` half passed on the working tree (13 core skills, no `formio-uag`). `skills update` does not re-resolve a local source, so the update half runs from the pushed branch. After release: a lock entry naming the old `plugin/skills/formio-api/SKILL.md` updated cleanly with `npx skills update`, which rewrote its `skillPath` to `plugins/formio-ai/skills/formio-api/SKILL.md`
- [x] 6.4 Dry-run `pnpm sync:extension uag` against a scratch copy of `formio/uag`; it writes the same `agent-plugin/` tree as on the base

### Refactor

- [x] 6.5 Review implementation and refactor as needed

## 7. Documentation and specs
<!-- depends_on: 5 -->

### Red

- [x] 7.1 List every markdown file outside `openspec/changes/archive/` and the skills trees that names an old path (the 5.6 grep, restricted to `*.md`)

### Green

- [x] 7.2 Rewrite those paths with a scripted substitution and read the whole diff: `CLAUDE.md` (Extensions and Skills Library paragraphs), `README.md`, `CONTRIBUTING.md` (add a table of client, manifest directory and marketplace index), `PROCESS.md`, `MARKETPLACE.md`, `llms-install.md`, `plugins/README.md`, each plugin README, `packages/skill-tests/README.md`, and the incidental path mentions in `openspec/specs/*/spec.md` (requirements this change modifies are left to the archive). Do not run Prettier on these files: rewrite paths only
- [x] 7.3 Collect every help.form.io and npm-README link into the old paths and hand the list to the user for the docs owner. Edit nothing outside this repository
- [x] 7.4 `openspec validate restructure-plugin-layout --strict` passes

### Refactor

- [x] 7.5 Review implementation and refactor as needed

## 8. Review fixes

### Red

- [x] 8.1 Write failing tests in `plugin-layout.test.ts`: `turbo.json` `globalDependencies` include `plugins/**` and every root marketplace index; `.dockerignore` excludes `plugins`, `.claude-plugin` and `.cursor-plugin` and has no `plugin` entry

### Green

- [x] 8.2 Add `.cursor-plugin/marketplace.json` to `turbo.json`; replace `.dockerignore`'s `plugin` with `plugins` and add `.cursor-plugin`
- [x] 8.3 Fix the wording the review found: `formio-extensions-skill` spec's leftover `extensions/`, the `plugin-layout` spec's "immediate child" (a file such as `plugins/README.md` is allowed), and the changeset's claim about which `repository` and `homepage` fields moved

### Refactor

- [x] 8.4 `openspec validate restructure-plugin-layout --strict`, `pnpm test`, `pnpm lint` and `pnpm format:check` pass
