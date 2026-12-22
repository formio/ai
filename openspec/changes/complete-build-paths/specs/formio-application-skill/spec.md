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
- That a workspace matching no row, and one whose `react` dependency belongs to Next.js, React Router framework mode or Remix, follows the document's "A framework outside the registry" section, which has the agent write the front end with the framework's own conventions on `formio-sdk` and `formio-form`, and never runs an Extend branch there.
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

### Requirement: IMPORT.md documents the import flow and error branches

`skills/formio-application/IMPORT.md` SHALL document:

- The offer-to-import gate (after the preflight has resolved the project and the planner has emitted its templates, before `project_import`).
- The pre-auth messaging (warn about browser window).
- The import-confirmation preview (URLs + plain-language template summary + a warning stating what the import replaces), and that the import is for a first build: an existing project is changed through `CHANGE.md`.
- The `project_import` invocation with `templatePath` and the caller's `cwd`.
- That `{{ config.<key> }}` values are set by the user in the portal's Public Configurations, never by a request the agent sends.
- The three error branches — auth failure (401/403), project not found (404), import validation failure (400) — each with a user-facing action.
- The headless-environment fallback (print the portal-login URL for manual open).

It SHALL refer to the import as Step 3 of the four-step flow, and SHALL NOT reference an MCP-configuration step: that step no longer exists, and this requirement continued to describe the gate as following it.

#### Scenario: IMPORT.md covers the required topics

- **WHEN** `IMPORT.md` is read
- **THEN** it names the `project_import` MCP tool
- **AND** it describes the browser-based portal-login trigger and the headless fallback
- **AND** it contains the import-confirmation preview wording including what the import replaces
- **AND** it does not call the import additive
- **AND** it documents the three error-handling branches by name

#### Scenario: IMPORT.md references no MCP-configuration step

- **WHEN** `IMPORT.md` is read
- **THEN** its description of the import gate names the preflight and the planner, not an MCP-configuration step
- **AND** it refers to the import as Step 3

### Requirement: CHANGE.md applies a change plan with the granular tools

`CHANGE.md` SHALL apply the planner's change plan behind one approval gate that lists every entity to create or update, in dependency order — roles, then resources (a new resource another new resource references created first, and a reference cycle closed afterwards with `form_update`), then forms, then actions — with `role_create`, `form_create`, `form_update` (reading each form with `form_get` first, and taking the user's agreement on history as those tools require), and the action tools, resolving machine names in the plan to ids from the project, including those inside `updates`: a select's `data.resource` and role names in `access` and `submissionAccess`. The default Save that `form_create` adds to each new form SHALL be updated to the planned Save, or deleted when the plan has none, and never joined by a second. Each entry in `updateActions` SHALL be applied with `action_update`, its `settings` merged into the stored ones. A failure SHALL stop the run and report what was applied and what was not; nothing applied SHALL be rolled back without the user's say-so.

#### Scenario: A new resource and its form are applied in order

- **WHEN** the change plan adds role `vendor`, resource `vendor`, and a `vendorRegister` form with Save and Role Assignment actions
- **THEN** the role is created first, then the resource, then the form, then the actions, each resolving names to ids from the project

#### Scenario: A login form keeps no Save

- **WHEN** the change plan adds a login form whose only action is Login
- **THEN** the default Save is deleted, and the approval gate listed that removal

## ADDED Requirements

### Requirement: The framework is checked before planning

`INTENT.md` SHALL have the framework checked before Step 2 on both branches: the one the user named on build-new, the workspace's on modify-existing. For one no skill here generates — outside the registry, or a server-rendered React framework — build-new SHALL ask whether to build in it anyway or use a registry framework, and modify-existing SHALL say so and continue. On modify-existing in a React workspace the gates in `formio-react/EXISTING.md` SHALL be settled before the project is changed.

#### Scenario: A Vue build is settled first

- **WHEN** the user asks for a new Vue application
- **THEN** the skill says no skill here generates Vue and asks how to proceed before planning

#### Scenario: A Next.js workspace

- **WHEN** intent is modify-existing and `package.json` lists `next`
- **THEN** the mismatch is raised before any change is applied to the project

### Requirement: A project with no planner files is adopted

`formio-application` SHALL route a request for a front end on a Form.io project that has its resources but no planner files through `references/adopt-existing-project.md`. That route SHALL derive the planner pair from `project_export` for the user to confirm, and SHALL hand off with `importStatus: 'adopted'` and the chosen resources in `newResourceNames`. It SHALL NOT call `project_import` or change the project.

#### Scenario: An existing template.json is kept

- **WHEN** the workspace already holds a `template.json`
- **THEN** the export does not overwrite it without the user's answer

#### Scenario: A React front end for a portal-built project

- **WHEN** the user asks for a React application on a project built in the portal and no planner files exist
- **THEN** the pair is derived from `project_export` and Step 4 runs without a plan or an import
