## Purpose

Defines the character budget every top-level skill description must fit, the rule that a description carries routing content only, and the structural test suite that enforces both library-wide.

## Requirements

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

### Requirement: Descriptions carry routing content only — no body content

Each top-level skill description SHALL consist of: a capability statement (one to two sentences), a trigger clause containing quoted example phrases, an optional boundary rule, and a `Not for:` clause naming sibling skills backticked. Descriptions SHALL NOT contain phase or step narrations, shell commands, URLs to external resources, or exhaustive API-method inventories — that content belongs in the SKILL.md body, which loads on activation.

#### Scenario: Not for clause present on every skill

- **WHEN** every `plugins/formio-ai/skills/*/SKILL.md` frontmatter is parsed
- **THEN** each `description` contains the substring `Not for`

#### Scenario: No flow narration in descriptions

- **WHEN** any top-level skill description is inspected
- **THEN** it contains no numbered phase/step narration and no fenced or inline shell command invocations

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

### Requirement: The top-level descriptions fit a combined budget

The combined whitespace-normalized length of every top-level `plugins/formio-ai/skills/*/SKILL.md` `description` SHALL be at most `LIBRARY_LISTING_BUDGET` (7,200 characters). Rationale: Claude Code lists every installed skill's description within one budget of 1% of the context window (about 8,000 characters on a 200k-token model) and drops the least-used skills' descriptions beyond it; at 7,200 the core install leaves room in that budget for skill names and some other installed skills, where 9,600 exceeded it on its own.

#### Scenario: A new skill grows the total past the budget

- **WHEN** a skill is added or a description lengthened so the top-level total exceeds the budget
- **THEN** the description-budget suite fails, naming the total and the budget

### Requirement: Extension descriptions meet the per-skill rules

Every `SKILL.md` under `plugins/formio-ai-*/skills/` SHALL meet the same per-skill description rules as a core skill: at most 1,024 characters whitespace-normalized, a `Not for:` clause, and no shell command, URL or numbered phase narration. Extension descriptions SHALL NOT count toward `LIBRARY_LISTING_BUDGET`, which measures the core install.

#### Scenario: An over-budget extension description

- **WHEN** an extension skill's description exceeds 1,024 characters
- **THEN** the description-budget suite fails, naming the extension file

#### Scenario: Core total excludes extensions

- **WHEN** the combined budget is computed
- **THEN** it sums only `plugins/formio-ai/skills/*/SKILL.md` descriptions

### Requirement: The catalog pays for each extension it routes

The `formio-extensions` description SHALL stay within the 1,024-character per-skill budget as extensions are added, and its text other than the trigger phrase groups SHALL leave room for four groups. Each registry row's trigger phrase group SHALL be at most 150 characters, and the catalog's `Not for:` clause SHALL name no extension's subject, so it holds unchanged as rows are added. When a new row would push the catalog past 1,024 characters, the change adding it SHALL tighten the existing groups or revisit the catalog design in its own `design.md`; the per-skill budget SHALL NOT be raised for it.

#### Scenario: Catalog over budget

- **WHEN** a new extension's trigger phrases push the catalog description past 1,024 characters
- **THEN** the description-budget suite fails, naming `formio-extensions`
