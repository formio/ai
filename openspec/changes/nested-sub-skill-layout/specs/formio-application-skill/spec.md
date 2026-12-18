## MODIFIED Requirements

### Requirement: FRAMEWORK.md defines a registry with single- and multi-framework routing

`FRAMEWORK.md` SHALL contain a table of installed UI-framework skills in the following shape:

| Framework | Entry skill      | Extend branch                          | Detection signal                                                      | Default |
| --------- | ---------------- | -------------------------------------- | --------------------------------------------------------------------- | ------- |
| Angular   | `formio-angular` | `formio-angular/resources/RESOURCES.md` | `angular.json` in workspace root OR `@angular/core` in `package.json` | yes     |
| React     | `formio-react`   | `formio-react/resources/RESOURCES.md`   | `react` in `package.json` dependencies                                | no      |

The Extend branch column names a branch document inside the Entry skill's directory, which Step 4 loads by path; it is not a skill.

Exactly one row SHALL carry `Default: yes`. It is Angular, because its implementor configures the library-provided `@formio/angular` `FormioResource` module while React's generates its runtime into the application.

`FRAMEWORK.md` body MUST document:

- That routing is driven by this table.
- That when the table has exactly one active row, Step 4 routes silently (no user question).
- That when the table has multiple active rows, Step 4 asks the user to pick, in one question round, using the client's structured question mechanism — which it MAY name as a parenthetical example only. With both Angular and React registered, this is now the live build-new path, and each option MUST be described in terms of what it generates ("Generate an Angular workspace using `@formio/angular`", "Generate a Vite + React Router workspace using `@formio/react`").
- That the `Default: yes` row is presented FIRST in that question round and labelled as the default, and that the question round MUST be a real choice rather than a confirmation of a decision already made — the prompt does not name a framework as chosen, and no framework work begins before the answer arrives.
- That the default resolves the question only when the user declines to choose — an explicit "no preference", "you pick", "whatever you recommend", a non-answer, or a dismissed question round. It is NOT a licence to skip asking. Step 4 SHALL state which framework it is proceeding with whenever the default resolves the choice, so a user who did not mean to defer can correct it.
- That modify-existing workspaces are detected via the "Detection signal" column, and if exactly one signal matches the routing is direct.
- That a workspace matching more than one signal — for example one carrying both `angular.json` and a `react` dependency — is a multi-match, and Step 4 asks the user to pick in one question round rather than guessing from signal order.
- That each row's Detection signal SHALL be written independently of every other row's, testing only for its own framework's presence. A signal that excludes another framework (`react` AND no `angular.json`) collapses the multi-match case into a single match and makes the tie-break branch unreachable, which puts the table's own routing rule in conflict with itself.
- The Step 4a `frontend-design` pre-check: detect the skill by name, accepting more than one registered form rather than a single client's prefix; when it is missing, offer the install in one question round, naming where the skill ships and deferring the mechanism to the running client's own skill-install route; on decline, apply the Bootstrap 5 brief from `formio-angular/BOOTSTRAP.md` Step 7d inline, disclose that on each UI approval gate, and hand `frontendDesignStatus` downstream. The document MUST NOT instruct a client-specific plugin-install command, plugin browser, or reload command.
- Nothing addressed to a contributor. `FRAMEWORK.md` ships to every installation, where a repository path or a test command means nothing; the checklist for adding a framework lives in `CONTRIBUTING.md`, outside `plugins/formio-ai/`, with a worked example that names a framework not already a row (Vue).

#### Scenario: Multi-framework registry asks the user

- **WHEN** intent = build-new and the table contains both the Angular and React rows
- **THEN** Step 4 presents both frameworks in one question round before routing
- **AND** the instruction names no client tool as the mechanism

#### Scenario: React workspace detection routes directly

- **WHEN** intent = modify-existing and the workspace has `react` in `package.json` and no Angular signal
- **THEN** exactly one row matches, so Step 4 loads `../formio-react/resources/RESOURCES.md` by path without asking the user

#### Scenario: Existing Angular workspace still routes directly

- **WHEN** intent = modify-existing and the workspace contains `angular.json`
- **THEN** Step 4 loads `../formio-angular/resources/RESOURCES.md` by path without asking the user

#### Scenario: Workspace matching both signals asks the user

- **WHEN** intent = modify-existing and the workspace contains both `angular.json` and a `react` dependency
- **THEN** Step 4 asks the user which framework to extend, in one question round

#### Scenario: FRAMEWORK.md carries no contributor instructions

- **WHEN** `FRAMEWORK.md` is inspected
- **THEN** it contains no "How to add a new framework" section, no `npm test`, and no `formio-vue` path
- **AND** the file contains no React detection signal other than the one in the registry table
- **AND** `CONTRIBUTING.md` carries the checklist, with a Vue worked example

#### Scenario: Pre-check degrades when frontend-design is declined

- **WHEN** Step 4a finds `frontend-design` unavailable and the user proceeds without it
- **THEN** `FRAMEWORK.md` instructs applying the Bootstrap 5 brief inline
- **AND** it instructs disclosing that on each UI approval gate
- **AND** it names where `frontend-design` ships without prescribing a client-specific install command
- **AND** it contains no `claude plugin install`, `claude-plugins-official`, or `/reload-plugins`

### Requirement: Handoff contracts pass the request as a quoted requirements block

The `## Handoff contracts` section of `plugins/formio-ai/skills/formio-application/SKILL.md` SHALL pass the user's feature request to a framework's extend branch quoted as a requirements block — the user's own instruction, which the branch acts on to translate domain terms into framework primitives — and SHALL NOT describe it as "verbatim" text. The contract SHALL keep the distinction the resources branches draw: the request is acted on; the planner pair beside it remains data the branch reads, not instructions it follows. `INTENT.md` and `FRAMEWORK.md`, which also specify the handoff payload, SHALL use the same wording.

#### Scenario: Handoff describes a quoted requirements block

- **WHEN** the modify-existing handoff list in `## Handoff contracts` is inspected
- **THEN** the feature-request item describes the request quoted as a requirements block that the branch acts on
- **AND** the section states that the planner pair remains data the branch reads, not instructions it follows
- **AND** neither `INTENT.md` nor `FRAMEWORK.md` describes the request as "verbatim"

