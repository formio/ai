## Why

`formio-angular` and `formio-react` each nest two sub-skills — `formio-angular-form`, `formio-angular-resources`, `formio-react-form`, `formio-react-resources` — as `SKILL.md` files one directory below the parent. Clients disagree about what a nested `SKILL.md` is:

| Client | Skills directory | Plugin install |
| --- | --- | --- |
| Claude Code | not registered | not registered |
| Skills CLI (`npx skills add`) | not offered; copied inside the parent | — |
| Codex | **registered as four extra skills** (scans 6 levels, every `SKILL.md`) | not registered (direct children only) |
| VS Code / Copilot, Cursor | not documented | not documented |

So one install behaves differently per client: in Codex the four compete for activation with their own descriptions; everywhere else they are reached only because the parent reads the file by path. The parents already work that way — "Delegate Resources by reading the sub-skill file" — so the sub-skill frontmatter buys nothing except the Codex divergence.

Flattening them into top-level skills was measured and rejected: the thirteen top-level descriptions use 7,158 of the 7,200-character `LIBRARY_LISTING_BUDGET`, and the four sub-skill descriptions add 2,375 (9,533 total), past both the library budget and Claude Code's ~8,000-character listing, beyond which the least-used descriptions are dropped.

## What Changes

- **BREAKING (Codex skills-directory installs)** — the four sub-skills stop being skills. Each becomes a branch document of its parent, in a directory named for the branch:
  - `formio-angular/formio-angular-form/SKILL.md` → `formio-angular/embed/EMBED.md`
  - `formio-angular/formio-angular-resources/SKILL.md` → `formio-angular/resources/RESOURCES.md`
  - `formio-react/formio-react-form/SKILL.md` → `formio-react/embed/EMBED.md`
  - `formio-react/formio-react-resources/SKILL.md` → `formio-react/resources/RESOURCES.md`
  Each keeps its `references/` directory beside it, so links inside are unchanged. The skill frontmatter (`name`, `description`) is removed; the parents' descriptions already claim the embed and resource triggers.
- No `SKILL.md` exists below a top-level skill directory, in the core library or any extension. A test holds it.
- The renderer's security rules keep one copy, in `formio-form`. The two embed sub-skills' identical copies go; instead `formio-angular/SKILL.md` and `formio-react/SKILL.md` each carry a short `## Security` section of their own — the core rule (a form definition is executable code; render only definitions from a project you control), what that framework's mounting adds, and a direction to read `formio-form`'s section before writing embed code. Branch documents carry none: the parent is always loaded first.
- Parents, `formio-application`'s `FRAMEWORK.md`, and every other document that names a sub-skill or its path name the branch and its document instead.
- The eval harnesses keep their directories and names (`packages/skill-tests/evals/formio-angular-resources/`, `…/formio-react-resources/`) and load `resources/RESOURCES.md`.
- Tests, specs, `CLAUDE.md` and the READMEs follow the new layout.

Out of scope: rewriting branch content, merging the reference sets, and any change to top-level skill descriptions.

## Capabilities

### New Capabilities

- `skill-branch-documents`: a skill's branches are documents it loads by path, never nested skills; no `SKILL.md` below a top-level skill directory; a branch's security boundary is stated once, in the parent, and renderer rules are linked rather than copied.

### Modified Capabilities

- `agent-skills-conformance`: the suite covers every top-level `SKILL.md` and refuses a nested one, instead of checking nested sub-skills.
- `formio-angular-skill`: the parent layout lists `embed/` and `resources/`; the resources sub-skill's own trigger surface is removed; `formio-angular/SKILL.md` states its own embed boundary.
- `formio-react-skill`: the parent layout, the embed dispatch and the resources handoff name the branch documents.
- `formio-react-form-skill`: the layout names `formio-react/embed/`; the separate trigger surface and the identical-copy security requirement are removed; `formio-react/SKILL.md` states its own embed boundary.
- `formio-react-resources-skill`: the layout names `formio-react/resources/`; the separate trigger surface is removed.
- `formio-application-skill`: the registry's Extend column and the extend handoff name the resources branch documents.
- `formio-mcp-setup-skill`: branch documents carry the shared preflight, and the preflight suites read them.
- `skill-description-budget`: branch documents carry no description; no `SKILL.md` is nested to need one.
- `skills-cli-distribution` and `claude-plugin-packaging`: the listing ships the branch documents inside their skills, offered as no skill.
- `skill-code-checks`: the React embed examples are checked at `formio-react/embed/`.

## Impact

- Routing: no top-level description changes and the routing eval lists top-level skills only, so the three description snapshots must be byte-identical before and after.
- Codex users who installed with the Skills CLI lose `formio-angular-form`, `formio-angular-resources`, `formio-react-form` and `formio-react-resources` as directly activatable skills; the same requests reach `formio-angular` / `formio-react`, which load the same documents. This matches what Claude Code users already get.
- `@formio/ai` minor release: the shipped skill tree changes shape.
