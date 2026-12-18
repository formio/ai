## 1. Prerequisites and baseline
<!-- depends_on: none -->

### Red

- [x] 1.1 Confirm `openspec validate separate-uag-extension` fails while `add-formio-uag-skill` is unarchived (the MODIFIED/REMOVED requirements have no base spec)

### Green

- [x] 1.2 Archive `add-formio-uag-skill` so `formio-uag-skill`, `formio-actions-skill`, `formio-form-skill` and the combined-budget requirement reach `openspec/specs/`; re-run `openspec validate separate-uag-extension`
- [x] 1.3 Take the routing-eval baseline on the base commit (`grade.py descriptions`, route, grade) and record its pass rate in `design.md`

### Refactor

- [x] 1.4 Review implementation and refactor as needed

## 2. Extensions scope in the skill-test helpers
<!-- depends_on: 1 -->

### Red

- [x] 2.1 Write failing test: the extensions scope enumerates `extensions/uag/skills/formio-uag/SKILL.md`, and the core top-level scope does not include it
- [x] 2.2 Write failing test: every library-wide suite listed in the `skill-extensions` spec runs over extension documents (a fixture extension file with a `${FORMIO_PROJECT_URL}` slot fails URL terminology; with a 1,100-character description fails the per-skill budget)
- [x] 2.3 Write failing test: `LIBRARY_LISTING_BUDGET` sums core descriptions only
- [x] 2.4 Write failing test: `packages/mcp-server/src/__tests__/skill-tool-references.ts` scans extension markdown

### Green

- [x] 2.5 Add `extensionsRoot`, `extensionSkills()` and `extensionDocuments()` to `helpers.ts`; route each library-wide suite through a combined enumerator
- [x] 2.6 Point the MCP server's tool-reference scan at both roots

### Refactor

- [x] 2.7 Review implementation and refactor as needed

## 3. Extension layout and the UAG move
<!-- depends_on: 2 -->

### Red

- [x] 3.1 Write failing test: `extensions/uag/` holds `package.json` (`@formio/ai-uag`), three manifests named `formio-ai-uag`, `README.md`, `CHANGELOG.md`, `skills/formio-uag/`; top-level entries match the extension allowlist; no eval tooling beneath it
- [x] 3.2 Write failing test: no extension manifest declares `mcpServers` and no `extensions/*/mcp.json` exists
- [x] 3.3 Write failing test: no relative link under `extensions/*/skills/` leaves the extension's `skills/` directory
- [x] 3.4 Write failing test: no markdown under `plugin/skills/` or `extensions/*/skills/` contains `plugin/skills/` or `extensions/`
- [x] 3.5 Move `packages/skill-tests/src/formio-uag/skill-structure.test.ts` to the new paths and add failing assertions: eleven references, `plugin/skills/formio-uag/` absent

### Green

- [x] 3.6 `git mv plugin/skills/formio-uag extensions/uag/skills/formio-uag` and `examples/agents/*` to `extensions/uag/examples/`; create `package.json`, the three manifests, README (with minimum core version) and CHANGELOG
- [x] 3.7 Replace the four relative links into core skills with backticked names
- [x] 3.8 Retarget `.claude/skills/formio-uag` to `../../extensions/uag/skills/formio-uag`; add `extensions/*` to `pnpm-workspace.yaml`
- [x] 3.9 Extend the shipped-surface boundary test with the extension allowlist

### Refactor

- [x] 3.10 Review implementation and refactor as needed

## 4. Extension core check
<!-- depends_on: 3 -->

### Red

- [x] 4.1 Write failing test: every extension `SKILL.md` preflight opens with the core-check paragraph naming `formio-mcp-setup`, `npx skills add formio/ai` and the `formio-ai` plugin
- [x] 4.2 Write failing test: the core-check paragraph is identical across extension skills (shared-prose suite), using a second fixture extension
- [x] 4.3 Write failing test: the no-install-commands suite allows an install route in an extension only inside the core-check paragraph

### Green

- [x] 4.4 Write the canonical core-check paragraph into `formio-uag`'s preflight
- [x] 4.5 Extend `no-install-commands-in-skills.test.ts` and the shared-prose suite with the extension exemption and identity rule

### Refactor

- [x] 4.6 Review implementation and refactor as needed

## 5. formio-extensions catalog skill
<!-- depends_on: 3 -->

### Red

- [x] 5.1 Write failing test: `plugin/skills/formio-extensions/SKILL.md` exists, `name: formio-extensions`, description has `Use when` and `Not for:` naming `formio-form-builder`, `formio-form`, `formio-application`, and names no extension skill
- [x] 5.2 Write failing test: the registry table parses; every row's Skill exists under `extensions/`; every extension has exactly one row; the UAG row carries `npx skills add formio/uag` and `formio-ai-uag`
- [x] 5.3 Write failing test: the body states the installed branch (load the skill, bare or namespaced), the missing branch (install route per client, reload note, no self-install, no domain work from memory, core-owned parts may proceed) and the declined branch
- [x] 5.4 Write failing test: the catalog's description is ≤1,024 characters and each phrase group ≤200; the no-install-commands suite allows extension routes in the catalog only

### Green

- [x] 5.5 Write the catalog `SKILL.md`: description, registry table with the UAG row, the three branches
- [x] 5.6 Add the `.claude/skills/formio-extensions` dev symlink; register the skill in both READMEs, `CLAUDE.md`, and the plugin manifests' descriptions

### Refactor

- [x] 5.7 Review implementation and refactor as needed

## 6. Core names no extension skill
<!-- depends_on: 5 -->

### Red

- [x] 6.1 Write failing test: no markdown under `plugin/skills/` outside `formio-extensions/` contains the name of any skill found under `extensions/*/skills/` (derived, not hard-coded)
- [x] 6.2 Update the description snapshot and collision guards to expect `formio-extensions` in the `formio-actions` and `formio-form` `Not for:` clauses

### Green

- [x] 6.3 Retarget `formio-actions` (description and Action Types section) and `formio-form` (description and agent section) to `formio-extensions`
- [x] 6.4 Make `formio-form-builder`'s edit lane accept a prepared change "from another skill" without naming one
- [x] 6.5 Remove `formio-uag` from the core Security-section list and add it to the extension list in `security-section-convention.test.ts`

### Refactor

- [x] 6.6 Review implementation and refactor as needed

## 7. Extension build and release
<!-- depends_on: 3 -->

### Red

- [x] 7.1 Write failing test: `buildExtension('uag')` writes `dist/extensions/uag/` without `node_modules` and stamps the package version into all three manifests
- [x] 7.2 Write failing test: the build fails on a missing manifest, on disagreeing source versions, and on an `mcpServers` key
- [x] 7.3 Write failing test: the release-coverage check requires a `@formio/ai-uag` changeset for a change under `extensions/uag/skills/` and not one for `@formio/ai`
- [x] 7.4 Write failing test: the sync script, given a tarball and a checkout, replaces `agent-plugin/` and writes a marketplace named `formio-uag` listing only `formio-ai-uag` with `source` `./agent-plugin`, `allowCrossMarketplaceDependenciesOn: ["formio"]`, and `dependencies: [{ "name": "formio-ai", "marketplace": "formio" }]` without a version; no `extensions/*/.claude-plugin/plugin.json` has `dependencies`
- [x] 7.5 Write failing test: `.claude-plugin/marketplace.json` has exactly one string-source entry (`formio-ai`, `./plugin`) and a `formio-ai-uag` entry with an `npm` source pinned to `extensions/uag/package.json`'s version and `dependencies: ["formio-ai"]`; the build fails on pin drift
- [x] 7.6 Write failing test: the sync step warns and succeeds when `EXTENSION_SYNC_TOKEN` is absent

### Green

- [x] 7.7 Add the `formio-ai-uag` marketplace entry; extend `pnpm sync:versions` to write its pinned version
- [x] 7.8 Add `scripts/build-extension.ts` and `pnpm build:extension`; extend `sync-manifest-versions.ts` and `require-release-coverage.ts` to extensions
- [x] 7.9 Add `scripts/sync-extension-repo.ts` and a release-workflow job that, after an extension publishes, opens or updates the pull request on its install repository using `EXTENSION_SYNC_TOKEN`
- [x] 7.10 Create the `travist` fine-grained token (contents + pull requests on `formio/uag`) and store it as `EXTENSION_SYNC_TOKEN`; check `formio/uag` for tracked agent-skill mirrors the `skills` CLI would also offer, and remove them there if present

### Refactor

- [x] 7.11 Verify end to end: `/plugin install formio-ai-uag@formio` installs core alongside; with only `formio/uag` added, record what `/plugin install formio-ai-uag@formio-uag` does about the `formio` marketplace and document the result in the extension README; `npx skills add formio/ai` offers no extension skill; `npx skills add formio/uag` offers `formio-uag` only
- [x] 7.12 Review implementation and refactor as needed

## 8. Routing eval install profiles
<!-- depends_on: 5, 6 -->

### Red

- [x] 8.1 Write failing test (`routing-eval-harness.test.ts`): `grade.py descriptions --profile core` excludes extension skills; `--profile core+uag` adds `formio-uag`
- [x] 8.2 Write failing test: every UAG-domain prompt in `evals.json` names `formio-extensions` for `core` and `formio-uag` (also accepting `formio-extensions`) for `core+uag`

### Green

- [x] 8.3 Add profile support to `grade.py` and per-profile expectations to `evals.json`; update the README runbook
- [x] 8.4 Run both profiles on the change; record pass rates and the per-prompt comparison against the baseline in `design.md`

### Refactor

- [x] 8.5 Review implementation and refactor as needed

## 9. Documentation and release notes
<!-- depends_on: 6, 7 -->

### Red

- [x] 9.1 Write failing test (`readme-install-routes.test.ts`): the root README lists `formio-uag` as an extension with `npx skills add formio/uag`, not in the core skill table

### Green

- [x] 9.2 Update root and plugin READMEs, `CLAUDE.md` (extension pattern, catalog, validators), `MARKETING.md`, `examples/README.md` (agentic examples now live with the extension)
- [x] 9.3 Add changesets: minor for `@formio/ai` with a note naming the extension's install command and its new namespaced name `formio-ai-uag:formio-uag`; initial release for `@formio/ai-uag`
- [x] 9.4 Run `pnpm test`, `pnpm lint`, `pnpm format`

### Refactor

- [x] 9.5 Review implementation and refactor as needed

## 10. Routing into extensions under pressure
<!-- depends_on: 8 -->

### Red

- [x] 10.1 Write failing test (`routing-eval-harness.test.ts`): `grade.py` accepts a `core-pressure` profile whose snapshot lists `formio-extensions` and the observed least-used core skills by name only, and grades only the prompts that name that profile
- [x] 10.2 Add routing prompts: mixed app-plus-agent and form-plus-agent requests; untested agentic phrasings (agent-ready, agentic workflow, conversational form, uploads read into fields, AI autofill, Run task on every submission); boundary prompts that must stay in core (a plain help desk, a plain contact form, a webhook on every submission, prefill from a profile). Every extension-domain prompt also names a `core-pressure` expectation
- [x] 10.3 Run the new prompts on the base descriptions in `core`, `core+uag` and `core-pressure`; record the failures in `design.md`
- [x] 10.4 Write failing test (`catalog.test.ts`): each trigger group is at most 150 characters, and the description's fixed text leaves room for four groups within 1,024; the catalog's Not-for clause names no extension's subject
- [x] 10.5 Write failing test: `formio-application` and `formio-form-builder` name `formio-extensions` in their descriptions, and `formio-application`'s intent step sends a part no core skill owns to the catalog

### Green

- [x] 10.6 Rewrite the catalog description: an extension-neutral fixed text and Not-for clause, and a UAG group covering every phrasing the eval adds within 150 characters
- [x] 10.7 Point `formio-application` and `formio-form-builder` at the catalog for agent-filled forms; add the intent-step rule
- [x] 10.8 Run all three profiles; no prompt that passed on the base fails; record results in `design.md`

### Refactor

- [x] 10.9 Correct `design.md`'s catalog capacity statement; review and refactor

## 11. Core listing budget
<!-- depends_on: 10 -->

### Red

- [x] 11.1 Write failing test (`description-budget.test.ts`): `LIBRARY_LISTING_BUDGET` is 7,200

### Green

- [x] 11.2 Trim the core descriptions to fit, cutting first from `Not for:` clauses whose neighbor the routing eval does not confuse, and keeping every phrase a suite pins
- [x] 11.3 Run all three profiles; no prompt that passed in 10.8 fails; record results and the new total in `design.md`
- [x] 11.4 Run `pnpm test`, `pnpm lint`, `pnpm format`

### Refactor

- [x] 11.5 Update the README budget notes and `CLAUDE.md`; review and refactor

## 12. Code-review fixes (PR #120 review)
<!-- depends_on: 7 -->

### Red

- [x] 12.1 Write failing test: `pnpm build:extension uag` and `pnpm sync:versions` (check and write, `--marketplace=`) fail, naming `@formio/ai-uag`, when the marketplace has no npm entry for it
- [x] 12.2 Write failing test: `pnpm sync:versions [--check] <manifest>` versions an extension manifest from the extension's `package.json`; `--marketplace=` with manifest paths is a usage error
- [x] 12.3 Write failing test: against a local bare `origin` and a recording fake `gh`, the sync pushes and opens a pull request on the first run, neither pushes nor edits on a repeat run with the pull request open, reopens one for an unchanged branch whose pull request closed, and names a failing git step without the token
- [x] 12.4 Write failing test: the `extension-sync` job gates on nothing the push changed (`HEAD^`, `fetch-depth`), runs under `!cancelled()`, and waits for npm only after a successful release job

### Green

- [x] 12.5 Add `findMissingMarketplaceEntries` to `scripts/extensions.ts`; fail the build and every `sync:versions` mode on a missing entry
- [x] 12.6 Version explicit manifest paths by their owning package.json (`manifestOwnerVersion`); reject `--marketplace=` with positional paths
- [x] 12.7 `sync-extension-repo.ts`: label each failing step; push only when the remote sync branch's tree differs; edit an open pull request only after a push
- [x] 12.8 Rewrite the `extension-sync` job to sync every extension npm lists, idempotently

### Refactor

- [x] 12.9 Review implementation and refactor as needed

## 13. Release order (before merging PR #120)
<!-- depends_on: 12 -->

Merging PR #120 drops `formio-uag` from core on `main` at once: the `formio` marketplace installs core from `./plugin` on the default branch, and `npx skills add formio/ai` reads the same tree. The extension's install routes must already resolve by then.

### Red

- [x] 13.1 Confirm `npm view @formio/ai-uag` returns E404 (the pin `0.0.0` resolves nowhere yet)

### Green

- [x] 13.2 Publish `@formio/ai-uag@0.0.0` by hand from the PR branch (`pnpm --filter @formio/ai-uag publish --access public --no-git-checks`, which builds `dist/extensions/uag` through `prepublishOnly`), so the marketplace's committed pin resolves the moment PR #120 merges
- [x] 13.3 On npmjs.com, configure a trusted publisher for `@formio/ai-uag` (repository `formio/ai`, workflow `release.yml`, no environment), matching `@formio/ai`'s, so the Version Packages release can publish 1.0.0 through OIDC
- [x] 13.4 Run the sync by hand (`EXTENSION_SYNC_TOKEN=… pnpm sync:extension uag` on the PR branch) and merge the pull request it opens on `formio/uag`
- [x] 13.5 Complete 7.11 against the published 0.0.0 and the merged `formio/uag`
- [x] 13.6 Merge PR #120, then the Version Packages pull request; confirm the release publishes `@formio/ai` 1.2.0 and `@formio/ai-uag` 1.0.0 and that `extension-sync` opens the 1.0.0 pull request on `formio/uag`; merge it

### Refactor

- [x] 13.7 Review implementation and refactor as needed
