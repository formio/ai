## Why

Every skill in `@formio/ai` is installed together, so every user pays for every description in a skill listing that Claude Code caps at 1% of the context window (about 8,000 characters at 200k tokens) and that every other installed plugin shares. The library's thirteen top-level descriptions already total 9,337 characters against a 9,600 cap, and `formio-uag` alone is 967 of them. PDF, eSign+ and the Enterprise Form Builder each need a skill of their own, and the core library cannot absorb them by shortening its other descriptions again.

Most users never touch the Universal Agent Gateway, and the ones who do are working in a product with its own repository, release cadence and audience. Moving `formio-uag` into a separately installed **extension** — `npx skills add formio/uag`, or a `formio-ai-uag` plugin — takes its cost out of the core install, and doing it as a general pattern lets PDF, eSign+ and the Enterprise Form Builder follow without redesigning anything.

## What Changes

- **Extension pattern.** A new top-level `extensions/` directory in this monorepo. Each extension is `extensions/<name>/`: its own package, its own Claude Code, Cursor and Agent Plugins manifests, its own `skills/` tree, and **no MCP server** — an extension requires the core library and uses its server. Extensions refer to core skills by name, never by relative link, because a plugin install puts them in a different directory.
- **`formio-uag` leaves the core library.** `plugin/skills/formio-uag/` moves to `extensions/uag/skills/formio-uag/`. `npx skills add formio/ai` and the `formio-ai` plugin no longer install it. Its preflight gains a core check: when the core library is absent it tells the user how to install `formio/ai`, and does nothing else. Not breaking: the catalog routes an agent on the new core version to the extension, the MCP server and every other skill are unchanged, and the only names that change are the skill's path and its Claude Code namespace (`formio-ai:formio-uag` → `formio-ai-uag:formio-uag`), which a CHANGELOG note covers.
- **New core skill `formio-extensions`** — a catalog. Its description carries a short trigger phrase per published extension; its body is a registry table, one row per extension (skill, what it covers, install route per client). When the extension's skill is installed it hands off to it; when not, it tells the user how to install it and does not attempt the extension's domain from memory. Adding an extension is a row plus a phrase, with no change to any other core skill.
- **Core names no extension skill.** `formio-actions`, `formio-form` and `formio-form-builder` stop naming `formio-uag` and hand agent work to `formio-extensions` instead; a test enforces that only the catalog names an extension's skill.
- **Shared validation covers extensions.** The library-wide suites (description budget, conformance, URL terminology, Security sections, shared prose, cross-reference integrity, agent-neutral prose, no install commands, shipped-surface allowlist, tool references) scan `extensions/*/skills/` as well as `plugin/skills/`, so an extension is held to the same rules and a core change that breaks a contract an extension depends on fails here.
- **Each extension is its own plugin in the `formio` marketplace.** `formio-ai-uag` is listed with an `npm` source and `dependencies: ["formio-ai"]`, so `/plugin install formio-ai-uag@formio` brings core with it; the `skills` CLI skips object sources, so `npx skills add formio/ai` stays core-only.
- **UAG examples move** from `examples/agents/` to `extensions/uag/examples/`.
- **Release and distribution.** Each extension is versioned by Changesets and published to npm as `@formio/ai-<name>` (`@formio/ai-uag`). The release workflow then opens a pull request on the extension's public install repository (`formio/uag`) that replaces a dedicated directory with the built extension and maintains that repository's `.claude-plugin/marketplace.json`, which is what makes `npx skills add formio/uag` and `/plugin marketplace add formio/uag` work.
- **Routing eval learns install profiles.** Prompts are graded against "core only" and "core + extension" listings, so a UAG prompt is expected at `formio-extensions` in one and `formio-uag` in the other.

## Capabilities

### New Capabilities

- `skill-extensions`: the extension contract — directory layout, manifests without an MCP server, the core-presence preflight, name-only references to core skills, core naming no extension skill, and library-wide validators covering extensions.
- `formio-extensions-skill`: the core catalog skill — its description budget, registry table, installed/not-installed branches, and refusal to work an extension's domain from memory.
- `extension-release`: building, versioning and publishing each extension, and syncing it to its public install repository.

### Modified Capabilities

- `formio-uag-skill`: lives under `extensions/uag/`, ships eleven references (`ai-document.md` included), carries the extension preflight, and names core skills without relative links. (Its spec reaches `openspec/specs/` when `add-formio-uag-skill` is archived, which this change does first.)
- `formio-actions-skill`: "Agent: Run task" is handed to `formio-extensions`, not `formio-uag`.
- `formio-form-skill`: agent work is handed to `formio-extensions`, not `formio-uag`.
- `skills-cli-distribution`: `npx skills add formio/ai` offers the core library only; the dev symlink for `formio-uag` points into `extensions/`; the no-repository-path rule covers extension markdown.
- `skill-description-budget`: the catalog's description is budgeted per extension, and extension descriptions are held to the same per-skill rules.
- `skill-routing-evals`: prompts carry an install profile.

## Impact

- **Moved:** `plugin/skills/formio-uag/` → `extensions/uag/skills/formio-uag/`; `.claude/skills/formio-uag` symlink retargeted.
- **New:** `extensions/uag/` (package, three manifests, README, CHANGELOG, assets); `plugin/skills/formio-extensions/SKILL.md`; `scripts/build-extension.ts`, a sync script, and a release-workflow job.
- **Edited skills:** `formio-actions`, `formio-form`, `formio-form-builder` (handoff prose and descriptions).
- **Tests:** `packages/skill-tests/src/skill-descriptions/helpers.ts` gains an extensions root that every library-wide suite reads; `formio-uag/skill-structure.test.ts` moves its paths; new suites for the catalog registry, the extension layout and the core-names-no-extension rule; `packages/mcp-server/src/__tests__/skill-tool-references.ts` scans extensions; routing eval `evals.json` and `grade.py` gain install profiles.
- **Release:** a new public npm package `@formio/ai-uag`; a repository secret `EXTENSION_SYNC_TOKEN` (a `travist` fine-grained token) able to open pull requests on `formio/uag`; `@formio/ai` takes a minor release with a CHANGELOG note naming the extension's install route and its new namespaced name.
- **Outside this repository:** `formio/uag` gains a root `.claude-plugin/marketplace.json` and the synced extension directory. No MCP server code changes.
- **Docs:** root and plugin READMEs, `CLAUDE.md`, `MARKETING.md`, `examples/agents/*` say that UAG work needs the extension.
