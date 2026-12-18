## Context

`@formio/ai` ships thirteen top-level skills as one unit through three routes: the `formio-ai` Claude Code plugin (marketplace `formio`, `source: ./plugin`), the Cursor and Agent Plugins manifests in the same tree, and `npx skills add formio/ai`, which reads the same marketplace manifest. Claude Code lists every installed skill's description within 1% of the context window and drops the least-used ones beyond it; `description-budget.test.ts` caps this library's share at `LIBRARY_LISTING_BUDGET` (9,600). Measured on this branch the core descriptions total 9,337 characters, of which `formio-uag` is 967 — the longest in the library.

`formio-uag` is already the most self-contained skill. Its only dependencies on the rest of the library are named handoffs: `formio-mcp-setup` (preflight), `formio-form-builder` (edit lane for form writes), `formio-resource-planner` and `formio-application` (first-build template injection, which by an earlier decision lives entirely in `formio-uag`), and four relative links (`../formio-api/SKILL.md` and three in references). In the other direction, `formio-actions`, `formio-form` and `formio-form-builder` name `formio-uag` in their descriptions or bodies.

The product's public repository is `formio/uag`, so the install command the product team wants, `npx skills add formio/uag`, resolves there. That repository has no skill tooling, and it is not where the library's validators live. The products expected to follow — PDF, eSign+, the Enterprise Form Builder — may have private source repositories.

`add-formio-uag-skill` is merged but not archived, so the `formio-uag-skill`, `formio-actions-skill` and `formio-form-skill` requirements this change edits are not yet in `openspec/specs/`. Archiving it is the first task.

## Goals / Non-Goals

**Goals:**

- A user who never needs the UAG never pays for its description.
- One pattern that PDF, eSign+ and the Enterprise Form Builder can each adopt by adding a directory, a registry row and a release entry — no change to the orchestrator or any other core skill.
- An agent with only the core library installed recognizes a UAG request and gets the user to the extension, rather than improvising UAG configuration.
- An extension is held to every rule a core skill is, by the same tests, and a core change that breaks an extension's contract fails in this repository.

**Non-Goals:**

- Splitting the core library itself (`formio-api`, `formio-sdk`, framework skills). The catalog makes that possible later; this change moves only `formio-uag`.
- Adding PDF, eSign+ or Enterprise Form Builder extensions. Registry rows exist only for published extensions.
- Plugin-level dependency declarations outside Claude Code. Claude Code's marketplace resolves `dependencies` (Decision 9); the `skills` CLI and Cursor do not, so the core check in each extension's preflight remains the guarantee there.
- Reducing the listing for a user who installs core plus every extension. That user's total grows by the catalog's description; see Risks.

## Decisions

### 1. Source stays in this monorepo; distribution is synced out

Extensions live at `extensions/<name>/` here. The release workflow publishes `@formio/ai-<name>` to npm and opens a pull request on the product's public repository that replaces `agent-plugin/` with the published tarball and maintains a root `.claude-plugin/marketplace.json` pointing at it.

- **Over moving the skill into `formio/uag`:** the validators (URL terminology, Security sections, shared prose, conformance, tool-reference scan) and the contracts with core skills would have to be duplicated in every product repository, and products with private source would need a separate public repository anyway. A synced directory gives every product one public install target without exposing its source.
- **Over a second plugin in this repository's marketplace with a relative source:** the `skills` CLI offers every relative-source plugin a marketplace lists, so `npx skills add formio/ai` would offer the UAG again and a default install would carry it. The extension IS listed in this marketplace, but with an `npm` object source, which the `skills` CLI skips (Decision 9).
- **Sync from the npm tarball, through a pull request:** the synced files are exactly the published version, and the product team keeps control of its default branch. A direct push would need a broader token and bypass their review.

### 2. A catalog skill in core, not the orchestrator

`formio-extensions` is a new top-level core skill. Routing happens on descriptions, so whichever skill recognizes an uninstalled extension must carry that extension's triggers in its description. Putting them in `formio-application` would blur the default "build me an app" route with agentic, PDF and eSign phrases and grow its description with every extension. A dedicated catalog keeps each extension's cost to one ≤200-character phrase group and one table row, and `formio-application` stays unaware of extensions, consistent with the earlier decision that UAG concerns never enter the orchestrator.

The catalog's description names no extension skill, so it routes identically whether or not the extension is installed. Its body first checks whether the row's skill is listed (bare or namespaced, the same detection `formio-application` uses for `frontend-design`) and hands off; otherwise it gives the install route and waits.

**The catalog does not install.** It tells the user the command, as `formio-application` does for `frontend-design`. Running a remote install from a skill is exactly what `no-install-commands-in-skills.test.ts` exists to prevent; the catalog is exempted for naming extension routes, not for running them.

**The catalog never works the domain from memory.** The value of `formio-uag` is facts an agent gets wrong without it (`agentRunTask` refused by `action_create`, version pinning, the UAG URL being a third value). A catalog that improvised when the extension is missing would reproduce the failure `add-formio-uag-skill` was written to fix.

### 3. Core names no extension; extensions name core by name only

On the core side, every mention of `formio-uag` becomes `formio-extensions` (descriptions of `formio-actions` and `formio-form`, bodies of those two and `formio-form-builder`), and `formio-form-builder`'s edit lane says it accepts a prepared change "from another skill" generically. A test fails any core file outside the catalog that names an extension's skill — derived from the extensions directory, so a new extension is covered without editing the test.

On the extension side, relative links into core skills are replaced by backticked names. A link like `../formio-api/SKILL.md` resolves in a skills-CLI install (both land in `.agents/skills/`) but not in a plugin install, where each plugin has its own cache directory.

Both directions together mean the extension can be installed or not and the core library never points at something absent.

### 4. The extension carries a core check, written once

The core library's preflight rule that "the setup skill is always present beside a gated skill" holds for core skills and is false for an extension installed alone. Each extension skill therefore opens its preflight with one canonical paragraph: if `formio-mcp-setup` is not listed, the core library is missing — name `npx skills add formio/ai` and the `formio-ai` plugin, then stop before anything that needs a core skill or a tool. The paragraph is identical across extensions, enforced by `shared-prose-stays-identical.test.ts`, and is the only place an extension names an install route. The rest of the shared preflight follows unchanged.

### 5. No MCP server in an extension

An extension declares no `mcpServers`. Two plugins each declaring `formio-mcp` would register every tool twice under different namespaces, and their pinned versions could disagree. The extension relies on the core plugin's server, reached through the core check.

### 6. Validators take an extensions scope

`packages/skill-tests/src/skill-descriptions/helpers.ts` gains `extensionSkills()` and `extensionDocuments()` alongside the core enumerators, and each library-wide suite iterates both. `LIBRARY_LISTING_BUDGET` stays measured over core only. As first planned it stayed at 9,600, the move freeing about 260 characters of headroom; group 11 lowered it to 7,200 once the core listing alone was measured over Claude Code's default listing budget (see "Routing into extensions under pressure"). The catalog's own budget is the per-skill 1,024 limit. As first written — 493 characters of fixed text and a 200-character cap per phrase group — it fitted two extensions, not the four or five first estimated here; group 10 rewrote it to fit four (150 characters per group, an extension-neutral fixed text). Past four, that change revisits the catalog (for example, grouping extensions by category) rather than raising the limit.

### 7. Naming

npm `@formio/ai-<name>` (`@formio/uag` is taken by the UAG server), plugin `formio-ai-<name>`, directory `extensions/<name>/`, synced path `agent-plugin/` in the install repository. In Claude Code the namespaced skill is `formio-ai-uag:formio-uag`.

### 8. Routing eval install profiles

The eval gains profiles (`core`, `core+uag`). The base commit has one listing containing `formio-uag`; it is compared against `core+uag` for continuity, and `core` is graded against the catalog. Baseline and result pass rates are recorded below after implementation.

### 9. Each extension is its own plugin in the `formio` marketplace

`.claude-plugin/marketplace.json` lists `formio-ai` (relative source `./plugin`) and one entry per extension:

```json
{
  "name": "formio-ai-uag",
  "source": { "source": "npm", "package": "@formio/ai-uag", "version": "1.0.0" },
  "dependencies": ["formio-ai"]
}
```

Claude Code users install with `/plugin install formio-ai-uag@formio` from the marketplace they already have, and `dependencies` installs the core plugin, and its MCP server, alongside it. Verified against Claude Code's marketplace reference: `npm` sources take `package`, `version` and `registry`, run no install scripts, and plugin entries take `dependencies`.

The `skills` CLI skips this entry: in `skills` 1.10.1 the marketplace reader `continue`s past any plugin whose `source` is not a string. So `npx skills add formio/ai` stays core-only, and skills-CLI users run `npx skills add formio/uag`, served by the synced `agent-plugin/` directory and the install repository's own marketplace, which uses a relative source. If a later `skills` release starts resolving object sources, the `skills-cli-distribution` scenario "Skills CLI offers core only" catches it.

**`npm` over `git-subdir` into `formio/uag`:** an npm source serves the published version the moment it is released, without waiting for the sync pull request to merge, and is byte-identical to what the sync writes. The version is pinned exactly, matching how the core manifests pin `@formio/mcp`, and `pnpm sync:versions` writes it during `changeset:version`.

### 10. Sync credential

The sync job authenticates with `EXTENSION_SYNC_TOKEN`, a fine-grained token of the `travist` account limited to contents and pull-request write on the install repositories. Pull requests on `formio/uag` are opened as that account. A missing secret skips the sync with a warning; npm and the `formio` marketplace are already current, and the sync is re-runnable.

### 11. Examples move with their extension

`examples/agents/admissions-workflow.md`, `claim-formflow.md` and `service-chat.md` are UAG prompts, so they move to `extensions/uag/examples/` and are synced to `formio/uag` with the rest of the extension. `examples/README.md` points to the extension for agentic examples.

### 12. The install repository's marketplace depends on core too

`formio/uag`'s synced marketplace is named `formio-uag`, declares `"allowCrossMarketplaceDependenciesOn": ["formio"]`, and its `formio-ai-uag` entry declares `"dependencies": [{ "name": "formio-ai", "marketplace": "formio" }]`. Claude Code's plugin-dependencies page places the allowlist on the root marketplace (the one hosting the plugin being installed), so `formio/ai` needs no change.

Dependencies go in marketplace entries only. An entry-level dependency Claude Code cannot resolve refuses the install with a message naming it; one in `plugin.json` lets the install finish and the plugin then fails to load. The doc does not say which wins when both are set, so the extension's `plugin.json` carries none. No `version` range is declared: Claude Code resolves a git-backed dependency's range against `<plugin>--v<version>` tags, and Changesets tags this repository `@formio/ai@<version>`, so any range would match nothing. Automatic dependency install on update needs Claude Code 2.1.319 or later; the extension README states both that and its minimum core version.

## Risks / Trade-offs

- [Claude Code users who add `formio/uag` as a marketplace get the extension without core] → The core check stops the skill and names the core install; the README and the catalog both point Claude Code users at the `formio` marketplace, where `dependencies` handles it.
- [A user with core and the extension installed carries both the catalog's and the extension's descriptions — about 600 characters more than today] → Accepted. The common case (core only) drops ~370 characters, and each future extension costs core users ~200 instead of ~1,000. The catalog's description is written to route the same request the extension claims, so the two converge rather than compete; the routing eval's `core+uag` profile measures it.
- [Two descriptions match a UAG request when the extension is installed] → The catalog's first step on activation is to hand off to the installed skill, so either route ends in `formio-uag`. The eval accepts both.
- [Existing `formio-ai` users silently lose `formio-uag` on upgrade] → A minor release of `@formio/ai` whose CHANGELOG names the install command and the new namespaced name (`formio-ai-uag:formio-uag`); the catalog routes their next UAG request to the install step, so the loss is discovered at the moment it matters, not as wrong output.
- [Version skew: a newer extension against an older core, or the reverse] → Extensions depend only on stable, named contracts (the preflight, `formio-form-builder`'s edit lane, the planner's template files), each tested in this repository on every change. The extension README names its minimum core version.
- [The sync pull request sits unmerged on `formio/uag`] → `npx skills add formio/uag` serves the last merged version; npm and the Changeset release are unaffected. The workflow updates the same pull request on each release rather than stacking them.
- [`formio/uag` already carries agent directories (e.g. OpenSpec mirrors) the `skills` CLI would also offer] → Verify before the first sync; apply this repository's own fix there (untrack generated mirrors) if so. Called out as a task.
- [A client lists a newly installed skill only after a reload] → The catalog tells the user to reload or start a new session if the skill does not appear, and to re-ask.
- [Agents with the catalog but no network or permission to install lose UAG help entirely] → The catalog says what is lost and continues with core-owned parts; improvising is the worse failure. This is a deliberate reduction for that user and is stated plainly in the README.

## Versioning

`@formio/ai` takes a **minor** release. The library's contract is what an agent can accomplish with it, and that holds: an agent on the new core version that receives a UAG request is routed by the catalog to the extension's install step rather than producing wrong output, and the MCP server and every other skill are untouched. What does change is narrow — a user's own text that names `formio-ai:formio-uag` or the old path, and environments where the user cannot install a second plugin — and the CHANGELOG states both. A major was considered and rejected: it signals a migration effort the user does not have to make, and the agent adapts on the next request.

## Migration Plan

1. Archive `add-formio-uag-skill` so its specs reach `openspec/specs/`.
2. Land the extension layout, validators and catalog in this repository with `formio-uag` moved; core still builds and passes every suite.
3. Release `@formio/ai-uag` first, merge the sync pull request on `formio/uag`, and verify `npx skills add formio/uag` and `/plugin marketplace add formio/uag` end to end.
4. Only then release `@formio/ai` without `formio-uag`, so there is never a window where the skill cannot be installed.

"Release `@formio/ai` without `formio-uag`" happens at merge, not at publish: the `formio` marketplace installs core from `./plugin` on the default branch and `npx skills add formio/ai` reads the same tree, so both drop the skill the moment PR #120 merges. Step 3 therefore runs before the merge, by hand, at the version the branch already pins: publish `@formio/ai-uag@0.0.0`, configure its npm trusted publisher (a package must exist before one can be added, and the release publishes only through OIDC), run `pnpm sync:extension uag` and merge the `formio/uag` pull request. The Version Packages release then publishes 1.0.0 through the workflow like any later version. Tasks group 13 holds the steps.

Rollback: revert the core release; `formio-uag` returns to the core plugin. The extension package can remain published.

## Open Questions

- ~~When a Claude Code user has added `formio/uag` but not `formio/ai` as a marketplace, does installing `formio-ai-uag@formio-uag` add the `formio` marketplace itself, prompt, or refuse?~~ Resolved by task 7.11: it refuses, with `Dependency "formio-ai@formio" (required by formio-ai-uag@formio-uag) not found. Is the "formio" marketplace added?`. The extension README's install table tells Claude Code users installing from `formio/uag` to add `formio/ai` first; the `formio` marketplace route needs no extra step.

## Routing eval results

- **Base commit** (`7c07b0d`, one listing of thirteen skills, `formio-uag` included; `.eval-artifacts/skill-routing/sep-base/`): **41/41**.
- **Change, `core` profile** (twelve core skills plus `formio-extensions`; `.eval-artifacts/skill-routing/sep-change/core/`): **41/41**. All six UAG prompts reached `formio-extensions`; both negatives (`uag-negative-embed`, `uag-negative-email`) stayed with `formio-form` and `formio-actions` and never reached the catalog.
- **Change, `core+uag` profile** (the same plus `formio-uag`; `.eval-artifacts/skill-routing/sep-change/core+uag/`): **41/41**. All six UAG prompts reached `formio-uag` directly rather than through the catalog, so the two descriptions converge as intended.
- **Per-prompt comparison:** every prompt that passed on the base passes on the change in `core+uag`, the profile matching the base's listing, with the same chosen skill for all 41; the 35 non-UAG prompts chose the same skill in all three runs.

## Routing into extensions under pressure (group 10)

The core listing alone (9,076 description characters plus names) exceeds Claude Code's default listing budget of about 8,000 characters on a 200k-token model, and over budget Claude Code drops the descriptions of the least-used skills first. The catalog is invoked least by design, so the route to an extension is weakest exactly when the listing is tight. Group 10 measures that with a `core-pressure` profile and twelve new prompts: mixed app-plus-agent and form-plus-agent requests, agentic phrasings the original six did not use, and four boundary prompts that must stay in core.

**Baseline** (`.eval-artifacts/skill-routing/pressure-base/`; the 41 original prompts reuse `sep-change`'s choices, whose descriptions are byte-identical):

- `core` 52/53 and `core+uag` 52/53. The one failure in both is `uag-mixed-helpdesk` ("a help desk where an AI agent triages every incoming ticket"), which went to `formio-application`: both the catalog and `formio-uag` disclaimed app builds, and no core skill pointed at the catalog. `formio-uag`'s first-build lane, written for exactly this request, was unreachable.
- `core-pressure` 13/14. With the catalog listed by name only, its name alone still drew most agentic prompts. `uag-mcp-claude` went to `formio-mcp-setup`. The two mixed prompts went to `formio-application` and `formio-form-builder` — accepted first stops only once those skills' intent steps send the agent part to the catalog (10.7), so at the base they are failures in substance.

**Decision — the orchestrator names the catalog, generically.** The earlier rule kept `formio-application` and `formio-resource-planner` free of extension concerns, with `formio-uag` editing a first build's template itself. That rule stays for every extension subject and action (the UAG, `agentRunTask`), and the planner still names nothing. The orchestrator gains one generic pointer — its description's Not-for names `formio-extensions` for forms an AI agent fills in or decides, and its intent step sends "a part no core skill owns" to the catalog before planning — because without it a mixed request never reaches the extension or its install route. Approved by the user on 2026-12-08. `formio-form-builder`'s intent step and `formio-mcp-setup`'s "not doing" list gain the same kind of handoff.

**Catalog capacity.** The catalog was rewritten to an extension-neutral fixed text of 407 characters and a 150-character UAG group, leaving room for four groups within 1,024 (557 characters today, from 692).

**Result** (`.eval-artifacts/skill-routing/g10/`): `core` 53/53, `core+uag` 53/53, `core-pressure` 14/14. Every prompt that passed on the base still passes. `uag-mixed-helpdesk` now reaches the catalog (and `formio-uag` in `core+uag`) directly; under pressure `uag-mcp-claude` reaches the catalog by name alone, and both mixed prompts go to the catalog rather than relying on the orchestrators' intent-step handoff. The four core boundary prompts stayed in core in every profile.

## Core listing budget (group 11)

`LIBRARY_LISTING_BUDGET` drops from 9,600 to 7,200, and the twelve core descriptions other than the catalog were shortened to fit: the core total is now 7,158 characters (from 9,072), catalog included. Cuts came first from `Not for:` clauses whose neighbor the eval does not confuse (`formio-angular` and `formio-react` naming each other, `formio-application` naming the planner, `formio-auth` naming the orchestrator), then from capability lists and duplicate trigger examples. Every phrase a suite pins was kept; where a cut broke a pin it was restored and the saving taken elsewhere.

**Result** (`.eval-artifacts/skill-routing/g11/`): `core` 53/53, `core+uag` 53/53, `core-pressure` 14/14 — no prompt that passed in group 10 fails. Under pressure two prompts took an accepted first stop rather than the catalog itself, as at the base: `uag-mcp-claude` reached `formio-mcp-setup`, whose "not doing" list sends it on to the catalog, and `uag-mixed-helpdesk` reached `formio-application`, whose intent step does the same. That is the route the body rules from group 10 exist for, and it is why the pressure profile accepts those stops.
