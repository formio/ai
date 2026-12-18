## MODIFIED Requirements

### Requirement: Parent skill directory layout

The skills library SHALL provide a parent skill `formio-angular` at `plugins/formio-ai/skills/formio-angular/` containing:

- `SKILL.md` — the parent skill file with frontmatter `name: formio-angular`
- `SETUP.md`, `BOOTSTRAP.md`, `CONFIG.md`, `AUTH.md` — phase documents for the application branch (no frontmatter)
- `resources/RESOURCES.md` and `resources/references/` — the resources branch: per-resource NgModule scaffolding, loaded by path as the application branch's last phase
- `embed/EMBED.md` and `embed/references/` — the embed branch: one form in an Angular page with `@formio/angular`'s `<formio>` component

No document in the tree other than `SKILL.md` SHALL carry skill frontmatter, and no `SKILL.md` SHALL exist below `formio-angular/`, per the `skill-branch-documents` capability. No eval harness SHALL live under `plugins/formio-ai/skills/`; the resources harness lives at `packages/skill-tests/evals/formio-angular-resources/`.

The directory `skills/formio-resource-angular/` MUST NOT exist. The symlink `.claude/skills/formio-angular` SHALL resolve to `../../plugins/formio-ai/skills/formio-angular`.

#### Scenario: Parent skill files exist

- **WHEN** the repository is inspected after the change is applied
- **THEN** `plugins/formio-ai/skills/formio-angular/SKILL.md`, `SETUP.md`, `BOOTSTRAP.md`, `CONFIG.md`, `AUTH.md`, `resources/RESOURCES.md` and `embed/EMBED.md` all exist
- **AND** `formio-angular-resources/` and `formio-angular-form/` do not exist under it
- **AND** `.claude/skills/formio-angular` resolves to `plugins/formio-ai/skills/formio-angular/`

#### Scenario: Branch and phase documents carry no frontmatter

- **WHEN** every markdown file under `formio-angular/` other than `SKILL.md` is parsed
- **THEN** none begins with a YAML frontmatter block

#### Scenario: Sub-skill directory name matches its declared name

- **WHEN** every `SKILL.md` under `plugins/formio-ai/skills/formio-angular/` is listed
- **THEN** the only one is `formio-angular/SKILL.md`, whose `name` is `formio-angular`, the name of its directory

#### Scenario: Sub-skill eval harness is relocated intact

- **WHEN** the resources eval harness is inspected
- **THEN** `packages/skill-tests/evals/formio-angular-resources/{evals.json,grade.py,README.md}` exist
- **AND** the README loads `plugins/formio-ai/skills/formio-angular/resources/RESOURCES.md`

#### Scenario: No stale links into the old sub-skill path remain

- **WHEN** every file under `plugins/formio-ai/skills/`, plus `CLAUDE.md`, `README.md` and `plugins/formio-ai/README.md`, is searched for `formio-angular-resources/` and `formio-angular-form/`
- **THEN** no matches are found

### Requirement: Documentation and cross-references reflect the new layout

`CLAUDE.md` SHALL, in its "Iterating on skills" section, name `formio-resource-planner` and `formio-angular` as the two skills that ship eval harnesses, with the resources branch located at `plugins/formio-ai/skills/formio-angular/resources/RESOURCES.md`. Any reference to `formio-resource-angular` by name SHALL be `formio-angular` or `formio-angular-resources` (whichever scope the reference intends) in `CLAUDE.md` and in any skill cross-links inside the skills library (notably `skills/formio-resource-planner/evals/README.md`).

Every path reference to the resources branch — in `CLAUDE.md`, `README.md`, `plugins/formio-ai/README.md`, the parent skill's `SKILL.md` / `BOOTSTRAP.md` / `AUTH.md`, the branch's own `references/*.md`, and its eval harness — SHALL point at `resources/RESOURCES.md`, never at the former `formio-angular-resources/SKILL.md`.

Eval artifact paths SHALL remain `.eval-artifacts/formio-angular-resources/` in `packages/skill-tests/evals/formio-angular-resources/{grade.py,README.md,evals.json}`, which keeps the name the branch had as a nested sub-skill.

#### Scenario: No stale skill-name references remain

- **WHEN** the repository is searched for the literal string `formio-resource-angular` after the change is applied
- **THEN** no matches are found outside of (a) archived change artifacts and (b) this change's own artifacts

#### Scenario: Documentation points at the renamed directory

- **WHEN** `CLAUDE.md` is inspected after the change is applied
- **THEN** it locates the resources branch at `plugins/formio-ai/skills/formio-angular/resources/RESOURCES.md`

#### Scenario: Eval harness paths resolve after the rename

- **WHEN** the harness's `grade.py` and `README.md` are inspected
- **THEN** every repository path they reference exists

## ADDED Requirements

### Requirement: The Angular skill states its own embed security boundary

`formio-angular/SKILL.md` SHALL carry the embed branch's `## Security` section, written per the `skill-branch-documents` capability, and `embed/EMBED.md` SHALL carry none.

#### Scenario: Angular security boundary is stated once

- **WHEN** `formio-angular/SKILL.md` and `formio-angular/embed/EMBED.md` are read
- **THEN** only `SKILL.md` has a `## Security` section
- **AND** it states that a form definition is executable code and renders only from a project you control
- **AND** it covers what the `<formio>` component adds: renderer options such as the sanitizer reach the renderer only through `[renderOptions]`
- **AND** it links `formio-form`'s `## Security` section and repeats none of its paragraphs

## REMOVED Requirements

### Requirement: Sub-skill description and trigger surface

**Reason**: `formio-angular-resources` is no longer a skill; it is the resources branch document `formio-angular/resources/RESOURCES.md`, which has no frontmatter and so no description. No client but Codex ever activated it on its own description.

**Migration**: Angular-named extension requests reach `formio-angular`, whose description already claims them, and its dispatch table loads `resources/RESOURCES.md`. The feature shapes and two-phase cadence the description trimmed into the body remain in `RESOURCES.md`.
