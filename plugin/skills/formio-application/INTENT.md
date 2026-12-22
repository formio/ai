# INTENT — Build-new vs. Modify-existing

This document is loaded by the parent `formio-application` skill during Step 1. It is **not** a standalone skill — no frontmatter, no independent trigger.

## The question

Ask in ONE question round, using the client's structured question mechanism (in Claude Code, `AskUserQuestion`), with exactly two explicit options plus a free-text answer for anything else. Do not add a third option — if your client does not offer free text automatically, say that the user can answer in their own words instead.

Ask: **"Are we building a new app, or extending one that already exists?"**

- **Build a new app** — "Start from your description, shape the data model, create the Form.io project resources, and scaffold a new application."
- **Modify / extend an existing app** — "Add a feature to an already-running application. We will check your Form.io project against its current version, plan only what the feature adds or changes, make those changes in the project, hand off to the framework's extend branch to wire them up, and then version the project."

## When to skip the question

Skip Step 1 when the user's phrasing already settles the intent:

- **Build-new implied** when the user says "build me an X", "create a Y", "I need a tool that...", "spin up a Z", "stand up a W", bare domain archetypes ("task manager", "help desk"), a new app that names a framework ("build me a CRM in Angular") — carry the framework to Step 4 — or they just gave a plain-language app description with no mention of an existing workspace. Confirm with a one-sentence restatement ("Got it — building a new X app from scratch.") and proceed.
- **Modify-existing implied** when the user says "also track X", "add a way to see Y", "each Z should have a list of W", "let users also do V", "fix the X page", OR when the working directory contains an existing workspace (`angular.json`, `package.json` with framework deps). Confirm with a one-sentence restatement ("Got it — adding this to your existing app.") and proceed.

When the user's phrasing is genuinely ambiguous, ask the question.

## A project that already exists

When the user wants a front end for a Form.io project that already has its resources — "a React app for the project I built in the portal" — and there is no `template.md` / `template.json` pair for it, neither branch below fits as written: there is nothing to plan and nothing to import. Follow [`references/adopt-existing-project.md`](./references/adopt-existing-project.md), which derives the pair from the project and rejoins at Step 4.

## Check the framework before planning

Do this before Step 2 on both branches. A framework this library has no skill for is still buildable, but the user should choose that before their project is changed, not after.

- **What to check.** On build-new, the framework the user named; when they named none, there is nothing to check and Step 4 asks. On modify-existing, the workspace: read `package.json` against the registry's Detection signals in [`FRAMEWORK.md`](./FRAMEWORK.md).
- **Next.js, React Router framework mode, Remix.** Their `react` dependency matches the React row, but `formio-react` generates client-rendered Vite applications and stops on these. On modify-existing also read, without changing anything, the two gates in [`formio-react/EXISTING.md`](../formio-react/EXISTING.md) (rendering mode and data router) and settle them now: the resources branch enforces them only after Step 3 has changed the project.
- **Anything else the registry does not list** — Vue, Svelte, Solid, plain JavaScript.

When the framework is outside the registry, or is one of the server-rendered React ones, say in one line that no skill here generates that application. On build-new ask, in one round, whether to build it in that framework anyway, following [`FRAMEWORK.md`](./FRAMEWORK.md) → "A framework outside the registry", or to use one from the registry. On modify-existing the framework is a fact, so say that you will follow that section and continue. Carry the answer to Step 4, which does not ask again.

## Downstream consequences

### Build-new branch

1. **Step 2 — Plan (full)** — `formio-resource-planner` produces the approved artifact pair `template.md` (architectural intent with Access Matrix + ER and Access Flow diagrams) and `template.json` (full project export with every resource, role, form, and action for the new app). The planner classifies each entity as a Resource (reusable data model) or a bespoke Form (purpose-specific data collection) — see `formio-resource-planner/SKILL.md` → "Resources vs. Forms" — so survey-like / one-off intakes become forms, not resources. The planner's own Phase A → Phase B gate is the only gate needed.
2. **Step 3 — Import** — `project_import` of the full template into the (empty) project, against the configuration the Preflight resolved.
3. **Step 4 — Framework routing** — hand off to the entry skill of the framework chosen from the registry in [`FRAMEWORK.md`](./FRAMEWORK.md) (Angular when the user does not choose).

Once the application is built, version the project: [`CHANGE.md`](./CHANGE.md) → "Finishing — version the project" proposes `1.0.0`, asks, tags it, and exports it over `template.json`.

The project configuration is NOT a step on this branch or the other one. Step 3 settles it with `project_get` when the import needs it, so neither list starts with a URL interview.

Do not ask the user "do you want to plan first?" — the planner is an internal step. The user described an app; you plan it.

### Modify-existing branch

1. **Before Step 2 — version check** — [`CHANGE.md`](./CHANGE.md) checks the project against its current version with `project_tag_list` and `compare: true`, surfaces changes made outside this workflow, and produces the baseline the planner reads.
2. **Step 2 — Plan (change)** — `formio-resource-planner` runs its change mode with the user's feature description and that baseline: it plans ONLY the roles, resources, fields, and actions the feature adds or changes, appends a dated change section to `template.md`, and emits `changes.json` — the new entities plus the updates to existing forms. Stash the `changes.json` path and the list of new resource names for Step 4.
3. **Step 3 — Apply** — [`CHANGE.md`](./CHANGE.md) applies `changes.json` with `role_create`, `form_create`, `form_update`, and the action tools, in dependency order, behind one approval gate. `project_import` is never called on this branch.
4. **Step 4 — Framework routing** — detect the framework from the workspace and load its extend branch document by path. For Angular that file is `../formio-angular/resources/RESOURCES.md`, relative to this file — the resources branch of the `formio-angular` skill. Load the file directly and follow its instructions inline. Pass the modify-existing payload in [`FRAMEWORK.md`](./FRAMEWORK.md) → "Handoff context reference" — the workspace root, the `template.md` and `changes.json` paths, the list of new resource names, and the user's feature request, quoted as a requirements block (the user's instruction to act on; the planner pair is data the branch reads). No URLs: the branch resolves the project with `project_get` for the workspace root.

Modify-existing skips nothing: it checks the version, plans, applies, and resolves the project configuration in the Preflight like every other branch, and once the feature is finished it versions the project ([`CHANGE.md`](./CHANGE.md) → "Finishing — version the project"). A workspace carries its URLs in its own `FormioAppConfig`, but that file is not the mapping the tools resolve against — a clone on a fresh machine has the former and not the latter.

## A part no core skill owns

Before Step 2 plans anything, check the request for a part no core skill owns — AI agents that fill in, triage, score or decide its forms, for example. Load `formio-extensions` for that part first. An extension installed for it can need to shape the first build itself, putting its own pieces into the template before the import, so it has to be reached before the planner runs; and when none is installed, the user learns its install route before the project is built without it. The rest of the request still runs here.

## Edge cases

- **User chose modify-existing but the working directory is empty.** There is no existing app to extend. Bounce back with a short message: "I don't see an existing app in this directory — did you mean to build a new one?" and re-prompt Step 1.
- **User chose build-new but there IS an existing app in the directory.** This is usually intentional (e.g., they want to start over in a sibling directory). Confirm once — "Heads up: this directory already has an app. Build-new will create a fresh workspace; would you like to use a different directory, overwrite, or cancel?" — and let them choose.
- **Modify-existing, but a new resource's name collides with an existing one.** The planner reads the existing names from its baseline and gives a new resource a new name (add a qualifier); `form_create` would otherwise fail on the duplicate path. Surface the collision to the user with the proposed rename before Step 3.
- **User answered in their own words instead of picking an option.** Interpret the reply. If it sounds like build-new, proceed build-new; if modify-existing, proceed modify-existing. If it is a third case we cannot route (e.g., "I just want to see my data"), say so and suggest the right skill (`formio-api/references/runtime-reports`, etc.).

## What to stash for later steps

Stash the answer as an intent flag (`build-new` or `modify-existing`) that downstream steps read:

- Build-new → run every step 2–4.
- Modify-existing → run the version check, step 2 (planner change mode), step 3 (apply with the granular tools), step 4 (extend branch), then version the project.
