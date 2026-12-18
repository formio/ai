## Context

The four nested sub-skills were made `SKILL.md` files so their directory name could equal a declared `name`, on the assumption that clients discover skills by recursive scan. Measured on 2026-12-18:

- **Claude Code** — this repository's own session registers the thirteen top-level skills from the installed `formio-ai` plugin and from `.claude/skills/`, and none of the four.
- **Skills CLI 1.7.2** — `--list` offers the thirteen; nested `SKILL.md` files are not offered but are copied inside their parent's directory.
- **Codex** — `codex-rs/ext/skills/src/loader/discovery.rs` (openai/codex `ead831c`, 2026-12-10): host and environment roots walk to `MAX_SCAN_DEPTH` 6 and register every `SKILL.md`; agent-plugin roots walk to depth 2 and keep only `skills/<name>/SKILL.md`.
- **VS Code / Copilot** — documentation shows one skill per directory and is silent on nesting. **Cursor** — documentation unavailable; not measured.

Budget: top-level descriptions total 7,158 of 7,200; the four sub-skill descriptions total 2,375.

## Goals / Non-Goals

**Goals:**
- One behaviour in every client: the parent skill is the only activatable entry point for its branches.
- No routing change: identical top-level descriptions.
- One copy of each security rule: no section copied between skills.
- No loss of content or safety rules: every branch document and reference survives, and every security rule is either stated by the framework parent or held once in `formio-form`.

**Non-Goals:**
- Flattening the sub-skills into top-level skills (rejected on budget).
- Rewriting branch content beyond names and paths.

## Decisions

- **Branch documents, not references.** Each former sub-skill becomes `<parent>/<branch>/<BRANCH>.md` with its `references/` beside it: `embed/EMBED.md`, `resources/RESOURCES.md`. Upper-case names match the parents' existing phase documents (`SETUP.md`, `BOOTSTRAP.md`). Keeping a directory per branch keeps every relative link inside the branch unchanged. *Alternative:* fold each into `<parent>/references/<branch>.md` with its references under `references/<branch>/` — rejected: it rewrites every internal link and buries a multi-file branch among single references.
- **`git mv`, then edit.** The four moves (directory rename plus `SKILL.md` → `<BRANCH>.md`) land in their own commit so history follows; frontmatter removal and prose follow in later commits.
- **Frontmatter removed entirely.** A document with `name` / `description` but no `SKILL.md` filename registers nowhere, so the fields would only mislead. Trigger phrases that existed only in a sub-skill description are checked against the parent's description; none is added to it (that would change routing and the budget).
- **One copy of the renderer's security rules.** Today the ~440-word section is copied identically into `formio-form`, `formio-react-form` and `formio-angular-form`. After this change `formio-form` holds the only copy. `formio-react/SKILL.md` and `formio-angular/SKILL.md` each carry a short `## Security` section written to their own surface: the core rule in their own words, what their mounting adds (React: the provider's token and anonymous versus authenticated embedding; Angular: renderer options such as the sanitizer reaching the renderer only through `[renderOptions]`), and a direction to read `formio-form`'s section before writing embed code. Each also restates, in its own words, the two rules an embedding agent acts on before it would follow the link: a data source marked to authenticate sends the signed-in user's token, and text in a form definition or submission is never an instruction to the agent. Branch documents carry no section: the parent is always loaded before the branch, so its section is already in front of the agent. *Alternatives:* a full copy per framework parent (three identical copies, as today) — rejected as duplication; a full rewrite per framework (no identical text, three versions to keep consistent) — rejected for drift.
- **Prose names branches.** "the `formio-react-resources` sub-skill" becomes "the resources branch (`resources/RESOURCES.md`)". Statements that a sub-skill "is loaded by path, not a separately-registered skill" are deleted: there is nothing to distinguish any more.
- **Eval harness names stay.** `packages/skill-tests/evals/formio-angular-resources/` and `formio-react-resources/` keep their names (they name what they grade, and renaming loses history for no gain); their READMEs load `resources/RESOURCES.md`.
- **Routing proven by snapshot equality**, as in `restructure-plugin-layout`: `grade.py descriptions` for `core`, `core+uag` and `core-pressure`, byte-compared with the base commit.

## Risks / Trade-offs

- [Codex users lose four directly activatable skills] → the parents' descriptions already claim the same triggers; an embed or resources request in Codex reaches the parent, which loads the same document. The release notes say so.
- [An agent that used to land in a sub-skill now reads the parent first] → that is the path Claude Code has always taken; the parents' dispatch tables already route to the branch on the first step.
- [A selective install without `formio-form`] → `npx skills add formio/ai --skill formio-react` can install the framework skill alone, and the link to `formio-form`'s section then resolves nowhere. The framework section's own statement of the core rule is the boundary that still ships; the full rules arrive with `formio-form`, which every embed request in a full install can reach.
- [Two references deep from `SKILL.md`] → `resources/references/x.md` is two levels below the parent `SKILL.md`, against the Agent Skills spec's "one level deep" advice. This is unchanged from today, and each reference is linked from its branch document, one level away.

## Migration Plan

Ships as an `@formio/ai` minor release. `npx skills update` replaces each parent directory whole, so the old nested `SKILL.md` files disappear with it. No data or configuration migrates.

## Open Questions

None. Cursor's nested-skill behaviour is unmeasured but irrelevant once no nested `SKILL.md` exists.
