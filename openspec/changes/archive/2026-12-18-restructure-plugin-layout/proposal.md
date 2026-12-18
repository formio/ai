## Why

The core plugin sits at `plugin/` and each extension at `extensions/<name>/`, two differently shaped trees with no common root. Every multi-client agent-plugin repository we measured — MongoDB's `mongodb/agent-skills` most completely — puts each plugin at `plugins/<plugin-name>/`, each with its own client manifest directories, and a marketplace index per client at the repository root. Phase 2 (more clients, official directory listings) and every planned extension (PDF, eSign+, Enterprise Form Builder) need that shape, so the layout has to settle first. Gap G4 of the MongoDB "For Agents" spike; the decisions to keep the monorepo and adopt `plugins/<name>/` are taken.

## What Changes

- **BREAKING (repository paths)** — `plugin/` moves to `plugins/formio-ai/` and `extensions/uag/` to `plugins/formio-ai-uag/`, with `git mv` so history follows. Each plugin directory is named for the plugin its manifests declare. No `plugin/` or `extensions/` directory remains. GitHub URLs into the old paths stop resolving.
- The core marketplace `.claude-plugin/marketplace.json` names `./plugins/formio-ai` as the core entry's `source`; the extension entry keeps its `npm` source, so `npx skills add formio/ai` still offers core skills only.
- A Cursor marketplace index is added at `.cursor-plugin/marketplace.json`, listing `formio-ai` and `formio-ai-uag` by path. Marketplace indexes for further clients arrive with `multi-client-distribution` (Phase 2); this change fixes where they go.
- A layout test holds the shape: every `plugins/*` directory is a plugin whose three manifests name the directory, every root marketplace entry with a path source resolves to one, and the paths the old layout used are gone.
- Build, sync, release-coverage and validator code finds plugins under `plugins/`: the skill-test helpers' roots, `scripts/extensions.ts`, the plugin and extension build scripts, `sync:versions`, `sync:pins`, `sync:plugin-server`, `check:releases`, the pnpm workspace, Turborepo inputs, CI and release workflows, `.gitignore`, `.prettierignore`, `.gitattributes`, and the `.claude/skills/` development links.
- Build outputs and release identities do not change: `dist/plugin/`, `dist/extensions/<name>/`, npm `@formio/ai` and `@formio/ai-<name>`, plugin names `formio-ai` and `formio-ai-<name>`, `pnpm build:extension <name>` with the short name, and the `formio/uag` sync.
- Documentation and specs that name a repository path are rewritten to the new paths: `CLAUDE.md`, `README.md`, `CONTRIBUTING.md`, `PROCESS.md`, `MARKETPLACE.md`, package READMEs, eval runbooks and `openspec/specs/`.

Out of scope: the nested framework sub-skills (the `agent-skills-conformance` follow-up measures and decides them), new client manifests, directory submissions, and any skill prose change.

## Capabilities

### New Capabilities

- `plugin-layout`: where plugins live in the repository, how a plugin directory is named and shaped, and where per-client marketplace indexes live.

### Modified Capabilities

- `skill-extensions`: an extension lives at `plugins/formio-ai-<name>/` rather than `extensions/<name>/`, and the library-wide validators enumerate extension roots from there.
- `extension-release`: `pnpm build:extension <name>` reads `plugins/formio-ai-<name>/`; its output path is unchanged.
- `skills-cli-distribution`: the core marketplace entry's `source` is `./plugins/formio-ai`.
- `agent-plugin-packaging`: the one-directory-serves-every-client rule applies to each directory under `plugins/`, and names the root marketplace index per client.

## Impact

- **Precondition:** `separate-uag-extension` (PR #120) is merged and archived first. Its `skill-extensions` and `extension-release` capabilities are the base this change's deltas modify.
- About 96 tracked code and config files and 70 markdown and spec files name the old paths; no runtime behaviour of the MCP server or of any skill changes.
- Users: Claude Code users who added the `formio` marketplace receive the new `source` on their next marketplace update. `npx skills update` resolves skills by name and treats a moved path as an update; verified rather than assumed (tasks). External links into `tree/main/plugin` or `tree/main/extensions/uag`, including the `@formio/ai-uag` npm `homepage` and help.form.io pages, need updating.
- Every `description` and all routing prose stay byte-identical. The routing eval judges only from its `descriptions.json` snapshot, so identical snapshots in all three profiles (`core`, `core+uag`, `core-pressure`), taken on the base and on the change, prove routing is unchanged; a full routing run is required only if a snapshot differs.
