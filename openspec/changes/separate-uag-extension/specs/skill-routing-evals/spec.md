## ADDED Requirements

### Requirement: Routing prompts are graded per install profile

The routing eval SHALL support install profiles: `core`, whose listing is every top-level skill under `plugin/skills/`, and one `core+<name>` profile per extension, whose listing adds that extension's top-level skills. `grade.py descriptions` SHALL take a profile and snapshot that listing. A prompt MAY name its expected skill per profile; a prompt that names one expected skill expects it in every profile. Every prompt whose subject is an extension's domain SHALL name an expected skill for `core` (the catalog, `formio-extensions`) and for that extension's profile (the extension's skill, with `formio-extensions` also accepted).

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
