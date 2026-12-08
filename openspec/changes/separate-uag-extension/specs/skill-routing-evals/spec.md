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
