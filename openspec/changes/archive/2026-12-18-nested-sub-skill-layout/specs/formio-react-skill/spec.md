## RENAMED Requirements

- FROM: `### Requirement: Handoff contract with the resources sub-skill`
- TO: `### Requirement: Handoff contract with the resources branch`

## MODIFIED Requirements

### Requirement: Parent skill directory layout

The skills library SHALL provide a parent skill `formio-react` at `plugins/formio-ai/skills/formio-react/` containing:

- `SKILL.md` — the parent skill file with frontmatter `name: formio-react`
- `SETUP.md` — workspace and project-URL resolution (no frontmatter)
- `BOOTSTRAP.md` — Vite + React Router + TypeScript workspace bootstrap and dependency installation; loaded by the greenfield branch only (no frontmatter)
- `EXISTING.md` — the existing-application branch: workspace inspection, the router check, and which prerequisites to backfill (no frontmatter)
- `CONFIG.md` — `FormioProvider` wiring and the generated `src/config.ts` (no frontmatter)
- `AUTH.md` — the generated login / register / logout routes, the root-loader current user, and `requireUser` loader protection (no frontmatter)
- `resources/RESOURCES.md` and `resources/references/` — the resources branch
- `embed/EMBED.md` and `embed/references/` — the embed branch

No document other than `SKILL.md` SHALL carry skill frontmatter, and no `SKILL.md` SHALL exist below `formio-react/`, per the `skill-branch-documents` capability; every other document is loaded by path.

No eval harness SHALL live under `plugins/formio-ai/skills/`; the resources harness lives at `packages/skill-tests/evals/formio-react-resources/` per the `shipped-surface-boundary` capability, and the embed branch has none.

A symlink `.claude/skills/formio-react` SHALL resolve to `../../plugins/formio-ai/skills/formio-react`.

#### Scenario: Parent skill files exist

- **WHEN** the repository is inspected after the change is applied
- **THEN** `plugins/formio-ai/skills/formio-react/SKILL.md`, `SETUP.md`, `BOOTSTRAP.md`, `EXISTING.md`, `CONFIG.md`, `AUTH.md`, `resources/RESOURCES.md` and `embed/EMBED.md` all exist
- **AND** `formio-react-resources/` and `formio-react-form/` do not exist under it
- **AND** no `evals/` directory exists anywhere under `plugins/formio-ai/skills/formio-react/`
- **AND** `.claude/skills/formio-react` resolves to `plugins/formio-ai/skills/formio-react/`

#### Scenario: Sibling documents carry no frontmatter

- **WHEN** every markdown file under `formio-react/` other than `SKILL.md` is parsed
- **THEN** none begins with a YAML frontmatter block

#### Scenario: Both sub-skill directories match their declared names

- **WHEN** every `SKILL.md` under `plugins/formio-ai/skills/formio-react/` is listed
- **THEN** the only one is `formio-react/SKILL.md`, whose `name` is `formio-react`, the name of its directory

### Requirement: The embed branch dispatches to `formio-react-form`

Rendering a single Form.io form inside a React page is served by the embed branch — formerly the nested sub-skill `formio-react-form`, now the branch document `embed/EMBED.md` — and `formio-react`'s dispatch table SHALL carry it as a live row:

| Branch | Request shape | Chain |
| --- | --- | --- |
| Embed a form | Render one Form.io form inside a React page | `SETUP.md` (project URLs only, when needed) → `embed/EMBED.md` |

The embed branch SHALL NOT run `BOOTSTRAP.md`, `EXISTING.md`, `CONFIG.md`, or `AUTH.md`, and SHALL NOT load `resources/RESOURCES.md`. Embedding one form is not an application build: it needs the project URLs and a provider, not a workspace, an auth surface, or a resource hierarchy. A request that turns out to want CRUD screens SHALL be re-dispatched to the appropriate CRUD branch rather than served from the embed branch.

The CRUD branches SHALL NOT document standalone form embedding; that boundary holds in the other direction too, and embedding guidance lives in the embed branch alone.

#### Scenario: Embed branch dispatches to the sub-skill

- **WHEN** the embed branch is selected
- **THEN** `formio-react` loads `plugins/formio-ai/skills/formio-react/embed/EMBED.md` by path
- **AND** it does not load `BOOTSTRAP.md`, `EXISTING.md`, `CONFIG.md`, `AUTH.md`, or `resources/RESOURCES.md`

#### Scenario: An embed request that wants CRUD is re-dispatched

- **WHEN** an embed request turns out to be a request for list, create, and edit screens over a resource
- **THEN** the skill re-dispatches to the greenfield or existing-application branch
- **AND** it says why the branch changed

#### Scenario: CRUD branches still do not absorb embedding

- **WHEN** the greenfield and existing-application chains are inspected
- **THEN** neither documents standalone form embedding as its own topic

### Requirement: Handoff contract with the resources branch

`formio-react` SHALL load `./resources/RESOURCES.md` by path as the last step of BOTH CRUD branches. The handoff payload SHALL use the same field names `formio-angular` uses, so `formio-application` needs no per-framework adaptation:

- `workspacePath`
- `templateMdPath` and `templateJsonPath`
- `userRequest` (extend path)
- `newResourceNames` (extend path)
- `frontendDesignStatus`

It SHALL additionally carry `branch` — `'greenfield'` or `'existing'` — plus, on the existing branch, what the inspection found: the app's design conventions, its authentication arrangement, and its current-user source.

URLs are deliberately absent from the payload, as they are for Angular: the resources branch resolves them with `project_get` and reconciles against the workspace's own generated config, which for React is `src/config.ts`. `FRAMEWORK.md` SHALL name each framework's equivalent rather than assuming Angular's path. The branch generates different code for an application whose auth and layout it must integrate with than for one whose auth and layout the greenfield chain just wrote, and it cannot tell the two apart from `workspacePath` alone.

#### Scenario: Sub-skill is loaded by path

- **WHEN** either CRUD branch reaches its resources step
- **THEN** the parent reads `plugins/formio-ai/skills/formio-react/resources/RESOURCES.md` from disk

#### Scenario: Branch travels with the payload

- **WHEN** the existing-application branch hands off
- **THEN** the payload names the branch and the inspection findings the resources branch must integrate with

#### Scenario: Payload field names match the Angular contract

- **WHEN** `formio-application` hands off to either framework skill
- **THEN** the payload field names are identical across the two
