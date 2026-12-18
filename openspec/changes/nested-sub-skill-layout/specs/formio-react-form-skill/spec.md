## RENAMED Requirements

- FROM: `### Requirement: Sub-skill layout`
- TO: `### Requirement: Embed branch layout`

## MODIFIED Requirements

### Requirement: Embed branch layout

The library SHALL provide the React embed branch at `plugins/formio-ai/skills/formio-react/embed/`, containing `EMBED.md` (no frontmatter) and a `references/` directory holding at least:

- `mounting.md` — rendering a form with the `Form` component: source precedence, pre-fill, options, custom form classes
- `control.md` — the event surface, the instance escape hatch, and reading and writing submission data from React
- `lifecycle.md` — what a reader must do to embed correctly, then the create/destroy internals as background
- `environments.md` — Vite, Next.js, and other build-environment requirements
- `provider.md` — `FormioProvider`, `useFormioContext`, URL sourcing, anonymous versus authenticated embedding, and multi-deployment setups
- `styling.md` — making a rendered form look right: the renderer stylesheet, template frameworks, and scoping

`formio-react/SKILL.md` loads `EMBED.md` by path; reference documents carry no frontmatter and are loaded by path from `EMBED.md`.

No eval harness is required for this branch; it generates no artifact to grade. Should one be added later, it SHALL live at `packages/skill-tests/evals/formio-react-form/` per `shipped-surface-boundary`, never under `plugins/formio-ai/skills/`.

#### Scenario: Sub-skill files exist

- **WHEN** the repository is inspected after the change is applied
- **THEN** `plugins/formio-ai/skills/formio-react/embed/EMBED.md` exists and carries no frontmatter
- **AND** each named reference exists under `embed/references/` and is non-empty
- **AND** no `evals/` directory exists under `plugins/formio-ai/skills/formio-react/embed/`

## ADDED Requirements

### Requirement: The React skill states its own embed security boundary

`formio-react/SKILL.md` SHALL carry the embed branch's `## Security` section, written per the `skill-branch-documents` capability, and `embed/EMBED.md` SHALL carry none.

#### Scenario: React security boundary is stated once

- **WHEN** `formio-react/SKILL.md` and `formio-react/embed/EMBED.md` are read
- **THEN** only `SKILL.md` has a `## Security` section
- **AND** it states that a form definition is executable code and renders only from a project you control
- **AND** it covers what `@formio/react` adds: the provider's token handling, and anonymous versus authenticated embedding
- **AND** it links `formio-form`'s `## Security` section and repeats none of its paragraphs

## REMOVED Requirements

### Requirement: Security prose is carried, not summarized

**Reason**: It required an identical copy of `formio-form`'s security section in the React embed sub-skill. The library now keeps one copy, owned by `formio-form`; the framework skill states its own boundary and links it.

**Migration**: `formio-react/SKILL.md` carries the React embed boundary (see "The React skill states its own embed security boundary"); `formio-form/SKILL.md` keeps the full renderer rules.


### Requirement: Trigger surface claims React-named embedding only

**Reason**: `formio-react-form` is no longer a skill; `embed/EMBED.md` has no frontmatter and so no description.

**Migration**: React-named embed requests reach `formio-react`, whose description claims "embed a Form.io form in React", and its dispatch table loads `embed/EMBED.md`. Framework-agnostic embed phrasing stays with `formio-form`, unchanged.
