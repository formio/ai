# skill-routing-evals Specification

## Purpose

How the library measures which skill a request reaches: a trigger-prompt eval over every registered skill's live description, run before and after any change to a description or to cross-skill routing prose.

## Requirements

### Requirement: A routing eval measures which skill a request reaches

`packages/skill-tests/evals/skill-routing/` SHALL hold an eval harness following the repository's harness layout: `evals.json` with trigger prompts, each naming the skill it should reach (or `none`) and any skill it must not reach; `grade.py`, which reads each run's chosen skill from `.eval-artifacts/skill-routing/iteration-N/` and writes `grading.json`; and `README.md`, the runbook. A run presents a grader subagent with the frontmatter `description` of every registered skill under `plugins/formio-ai/skills/` — read at run time, never copied into the harness — and one prompt, and records the skill it would activate. The prompt set SHALL cover every routing boundary this library draws: build-an-app with and without a named framework and with and without an existing plan, extension of an existing workspace, embedding a form, standalone form creation, data-model-only planning, endpoint lookups, SDK calls, schema questions, per-form actions, application auth, and MCP setup and login.

#### Scenario: Harness layout

- **WHEN** `packages/skill-tests/evals/skill-routing/` is listed
- **THEN** it contains `evals.json`, `grade.py`, and `README.md`
- **AND** `evals.json` names, for each prompt, the expected skill

#### Scenario: Descriptions are read at run time

- **WHEN** `grade.py` and `README.md` are read
- **THEN** neither contains a copy of any skill's description

### Requirement: Routing changes do not regress the routing eval

A change to a skill `description` or to cross-skill routing prose SHALL record the routing eval's pass rate on the base commit and on the change, in the change's `design.md`; no prompt that passed on the base SHALL fail on the change. A prompt the change is meant to fix SHALL pass on the change.

#### Scenario: Baseline and result recorded

- **WHEN** this change's `design.md` is read after implementation
- **THEN** it records the routing eval's pass rate on `main` before any edit and on the finished change
- **AND** every prompt that passed on `main` passes on the change

### Requirement: Routing prompts are graded per install profile

The routing eval SHALL support install profiles: `core`, whose listing is every top-level skill under `plugins/formio-ai/skills/`, and one `core+<name>` profile per extension, whose listing adds that extension's top-level skills. `grade.py descriptions` SHALL take a profile and snapshot that listing. A prompt MAY name its expected skill per profile; a prompt that names one expected skill expects it in every profile. Every prompt whose subject is an extension's domain SHALL name an expected skill for `core` (the catalog, `formio-extensions`) and for that extension's profile (the extension's skill, with `formio-extensions` also accepted).

A change that moves a skill out of the core library into an extension SHALL compare, per prompt, the base commit's single-profile result against the change's result in the profile that installs that skill, and the core-profile result against the catalog. No prompt that passed on the base SHALL fail on the change in the profile that corresponds to its base listing.

#### Scenario: UAG prompt in both profiles

- **WHEN** a prompt asking to add a chat to a form is graded
- **THEN** under `core` it passes when the grader chooses `formio-extensions`
- **AND** under `core+uag` it passes when the grader chooses `formio-uag` or `formio-extensions`

#### Scenario: Core prompts are unaffected by an extension

- **WHEN** a prompt asking to embed a form is graded under `core` and `core+uag`
- **THEN** it expects `formio-form` in both

### Requirement: A pressure profile measures the route to extensions with the catalog listed by name only

The routing eval SHALL offer a `core-pressure` profile: the `core` listing with the descriptions of `formio-extensions` and of the core skills observed to lose theirs first in an over-budget listing replaced by their bare names, as Claude Code lists a skill whose description it dropped. Only prompts whose `profiles` object names `core-pressure` SHALL be graded in it. Every prompt whose subject is an extension's domain SHALL name a `core-pressure` expectation, so the route to an extension is measured when the catalog's own description is not in context.

#### Scenario: Catalog listed by name only

- **WHEN** `grade.py descriptions --profile core-pressure` runs
- **THEN** `formio-extensions` appears in the snapshot with an empty description
- **AND** grading covers only prompts that name `core-pressure`

### Requirement: Mixed requests are measured

The routing prompts SHALL include requests that combine core work with an extension's subject — an application whose forms an agent triages, a new form an agent fills in — and SHALL expect them to reach the catalog under `core` and the extension's skill under its profile.

#### Scenario: Help desk with agent triage

- **WHEN** "build me a help desk where an AI agent triages every incoming ticket" is graded under `core`
- **THEN** it passes when the grader chooses `formio-extensions`
