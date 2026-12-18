## MODIFIED Requirements

### Requirement: Every top-level skill description fits the 1,024-character budget

Every direct-child skill of the library — each `plugins/formio-ai/skills/*/SKILL.md` — SHALL have a frontmatter `description` whose whitespace-normalized length (whitespace runs collapsed to single spaces) is at most 1,024 characters. Rationale: the agent's skill listing truncates long descriptions (observed at ~1,535 characters), and the library's `Not for:` routing clauses sit last — the budget guarantees they are always visible. The same 1,024-character limit is the Agent Skills specification's hard maximum.

The library ships no nested skill: a skill's branches are branch documents (e.g., `plugins/formio-ai/skills/formio-angular/resources/RESOURCES.md`) with no frontmatter and so no description to bound. The library-wide `agent-skills-conformance` suite applies the same 1,024-character rule to every `SKILL.md` and refuses one nested below a top-level skill directory, which Codex would register as a skill of its own.

#### Scenario: All bundled descriptions under budget

- **WHEN** every `plugins/formio-ai/skills/*/SKILL.md` frontmatter is parsed
- **THEN** each `description`, whitespace-normalized, is ≤ 1,024 characters

#### Scenario: A new skill over budget fails the suite

- **WHEN** a skill is added whose description exceeds the budget
- **THEN** the description-budget test suite fails, naming the skill and its measured length

#### Scenario: Nested sub-skill descriptions are also bounded

- **WHEN** `plugins/formio-ai/skills/formio-angular/resources/RESOURCES.md` is parsed
- **THEN** it has no frontmatter, so it carries no description for a client to list
- **AND** no `SKILL.md` exists below a top-level skill directory to carry one

### Requirement: A structural test suite enforces the budget library-wide

The repository SHALL contain a test suite under `packages/skill-tests/src/skill-descriptions/` that scans every top-level `plugins/formio-ai/skills/*/SKILL.md`, asserts the budget and the `Not for:` presence, and locks the resolved trigger collisions in place (collision guards for the planner/application, form/form-builder, schema bare-noun, and actions/auth boundaries, each asserting backtick-delimited names where the two names could be confused — `formio-form` vs `formio-form-builder` in particular).

The suite's skill enumeration helper SHALL expose both scopes: the top-level set used by the routing and collision assertions, and a recursive set covering every `SKILL.md` in the library, used by the budget assertion and by the `agent-skills-conformance` suite, which fails on any `SKILL.md` the recursive set finds below a top-level skill directory. Neither scope SHALL be derived by listing directories that happen to be one level deep only.

#### Scenario: Suite runs in pnpm test

- **WHEN** `pnpm test` runs
- **THEN** the `skill-descriptions` suite executes the budget scan and the collision guards
- **AND** all assertions pass against the current library

#### Scenario: Recursive enumeration finds nested skills

- **WHEN** the enumeration helper's recursive scope is evaluated
- **THEN** it includes every top-level `plugins/formio-ai/skills/*/SKILL.md`
- **AND** it includes no `SKILL.md` below a top-level skill directory, and the conformance suite fails naming the path if one appears

