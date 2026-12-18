## Context

Today the core plugin is `plugin/` and the one extension is `extensions/uag/`. The two directories already carry the same three manifests (`.claude-plugin/plugin.json`, `.cursor-plugin/plugin.json`, Agent Plugins `plugin.json`), but they sit under different parents, so every tool that needs "all plugins" special-cases the core: `packages/skill-tests/src/skill-descriptions/helpers.ts` hardcodes `plugin/skills` and scans `extensions/*`; `scripts/extensions.ts` scans `extensions/`; `grade.py` maps `core+<name>` to `extensions/<name>/skills`; the workspace lists `plugin` and `extensions/*` separately.

The MongoDB spike found the industry shape is `plugins/<plugin-name>/` per plugin plus one marketplace index per client at the repository root (`.claude-plugin/marketplace.json`, `.cursor-plugin/marketplace.json`, `.github/plugin/marketplace.json`, `.agents/plugins/marketplace.json`). Phase 2 adds clients and their indexes; it needs this layout first.

Measured against `skills` CLI 1.7.2 (the version `npx skills` resolves today):

- It searches the repository root, `skills/`, the agent skill directories (`.claude/skills/` and peers) and, from `.claude-plugin/marketplace.json`, the `skills/` directory of each entry whose `source` is a string path. It never scans `plugins/*` by convention.
- Entries with an object `source` (our `npm` entry for `formio-ai-uag`) are skipped. Moving the extension under `plugins/` therefore does not leak it into `npx skills add formio/ai`.
- A plugin's `skills/` directory is walked one level deep, so nested sub-skills are copied with their parent but not registered as skills. That is evidence for the follow-up change, not this one.
- `skills update` re-resolves each locked skill by name and records a changed `skillPath` as an update, so existing installs should follow the move. Task 6.3 verifies this rather than relying on reading the source.

## Goals / Non-Goals

**Goals:**

- One parent for every plugin, each directory named for its plugin, with no special case for the core in path discovery.
- Root marketplace indexes for the two clients we already ship manifests for, at the locations Phase 2 extends.
- No change to anything a user installs: names, build outputs, skill bytes, server behaviour, routing input.

**Non-Goals:**

- The nested framework sub-skills, frontmatter additions and an external Agent Skills validator (the conformance follow-up).
- Codex, Copilot and VS Code, or Gemini manifests and their indexes, and directory submissions (`multi-client-distribution`).
- Renaming `dist/` outputs, npm packages or plugins.

## Decisions

**Directory name equals plugin name (`plugins/formio-ai`, `plugins/formio-ai-uag`).** The alternative was short names (`plugins/core`, `plugins/uag`). Matching the manifest `name` is what MongoDB does, lets one test check every directory against its manifests, and makes a marketplace `source` readable on sight. The extension's short name, still used by `pnpm build:extension <name>`, the `core+<name>` routing profile and `dist/extensions/<name>/`, is derived by removing the `formio-ai-` prefix. Keeping those three unchanged keeps the release pipeline and its tests as they are.

**The core is the directory named `formio-ai`; an extension is any other `plugins/formio-ai-*` directory holding a `package.json`.** The alternatives were to tag the core in `package.json` or to treat `formioExtension` as the marker. A fixed name is the simplest rule, and the layout test rejects any `plugins/` child that is neither.

**Build outputs and identities are unchanged.** `dist/plugin/` and `dist/extensions/<name>/` stay, as do `publishConfig.directory` targets (re-pointed relatively, since the source moved one level deeper for the core), and the `formio/uag` sync, which consumes the published tarball and not the source path. Renaming outputs would touch the release workflow, the sync script, the smoke tests and the npm `files` contract for no user-facing gain. The spec scenario "Built trees are unchanged" makes this checkable: diff `dist/` before and after.

**Explicit `source` paths in marketplace indexes, not `metadata.pluginRoot`.** Both are understood by the `skills` CLI. Explicit paths are what MongoDB's Cursor and Copilot indexes use, and they read without knowing the convention.

**The Cursor index lists both plugins by path.** Cursor resolves path sources, and Cursor does not run the `skills` CLI. Only `.claude-plugin/marketplace.json` feeds `npx skills add`, and it keeps the `npm` source for the extension, so a path source in the Cursor index does not expose the extension to the CLI. The Cursor install is verified by hand (task 6.2); we have not verified it before.

**`git mv` in its own commit, before any content edit.** That gives a pure-rename commit, so `git log --follow` and `git blame` keep history, and later commits diff cleanly. Tests are red between the two commits, so they land together in one pull request.

**Path mentions in documentation and specs are rewritten mechanically.** Requirements whose rule is about location get MODIFIED deltas (this change's `specs/`). Every other mention of `plugin/…` or `extensions/<name>/…` in `openspec/specs/`, `CLAUDE.md`, the READMEs and the eval runbooks is incidental: it names where a file lives, not what it must do. It is rewritten in place, with a scripted substitution reviewed by diff. Copying some 30 specs' requirements into deltas only to change a path would make the archive diff unreadable. Archived changes under `openspec/changes/archive/` are history and are not edited.

**Routing proof by snapshot equality.** The routing eval grades only from `descriptions.json`, so a byte-identical snapshot in each profile proves identical routing input. That is cheaper and stronger than re-running the subagents, whose answers vary run to run.

## Risks / Trade-offs

- **External links into `tree/main/plugin` or `tree/main/extensions/uag` break.** These include the npm `homepage` of `@formio/ai-uag`, help.form.io pages and old issues. Mitigation: update the package metadata in this change, list every help.form.io link found for the docs owner (task 7.3), and mention the move in the core changeset so it appears in release notes.
- **Open branches conflict on every moved file.** Mitigation: land directly after PR #120 merges, announce the cut-over, and rebase open work with `git rebase` (rename detection carries edits across the move).
- **A path string survives somewhere a test does not look.** Examples are a workflow `paths:` filter, a husky hook or a Turborepo input, and the symptom would be a silently skipped job. Mitigation: task 5.6 greps the tracked tree for the old path patterns, outside archived changes and changelogs, and the result must be empty or explained.
- **The Cursor index format differs from what MongoDB's precedent suggests.** Mitigation: hand verification in task 6.2. If Cursor rejects the index, ship without it and move the index to Phase 2 rather than block the move.
- **A user's Claude Code marketplace cache holds the old `source`.** `/plugin marketplace update formio` refreshes it. A stale cache keeps serving the installed copy and does not break it.

## Migration Plan

1. PR #120 merges and `separate-uag-extension` is archived (its task 7.11 complete), so `skill-extensions` and `extension-release` exist as main specs.
2. One pull request, in order: the failing layout test; the `git mv` commit; path updates until the suite passes; the Cursor index; docs and specs rewrite; verification.
3. Release: a patch changeset for `@formio/ai` noting the repository move. `@formio/ai-uag` needs one too, since `check:releases` counts its directory as changed.
4. Rollback: revert the pull request. Nothing published depends on the source paths, and users' installs keep working on either layout.

## Open Questions

- Whether help.form.io links into the repository exist and who updates them. Task 7.3 collects them; the answer belongs to Phase 4's docs owner.
