## MODIFIED Requirements

### Requirement: The top-level descriptions fit a combined budget

The combined whitespace-normalized length of every top-level `plugin/skills/*/SKILL.md` `description` SHALL be at most `LIBRARY_LISTING_BUDGET` (7,200 characters). Rationale: Claude Code lists every installed skill's description within one budget of 1% of the context window (about 8,000 characters on a 200k-token model) and drops the least-used skills' descriptions beyond it; at 7,200 the core install leaves room in that budget for skill names and some other installed skills, where 9,600 exceeded it on its own.

#### Scenario: A new skill grows the total past the budget

- **WHEN** a skill is added or a description lengthened so the top-level total exceeds the budget
- **THEN** the description-budget suite fails, naming the total and the budget

## ADDED Requirements

### Requirement: Extension descriptions meet the per-skill rules

Every `SKILL.md` under `extensions/*/skills/` SHALL meet the same per-skill description rules as a core skill: at most 1,024 characters whitespace-normalized, a `Not for:` clause, and no shell command, URL or numbered phase narration. Extension descriptions SHALL NOT count toward `LIBRARY_LISTING_BUDGET`, which measures the core install.

#### Scenario: An over-budget extension description

- **WHEN** an extension skill's description exceeds 1,024 characters
- **THEN** the description-budget suite fails, naming the extension file

#### Scenario: Core total excludes extensions

- **WHEN** the combined budget is computed
- **THEN** it sums only `plugin/skills/*/SKILL.md` descriptions

### Requirement: The catalog pays for each extension it routes

The `formio-extensions` description SHALL stay within the 1,024-character per-skill budget as extensions are added, and its text other than the trigger phrase groups SHALL leave room for four groups. Each registry row's trigger phrase group SHALL be at most 150 characters, and the catalog's `Not for:` clause SHALL name no extension's subject, so it holds unchanged as rows are added. When a new row would push the catalog past 1,024 characters, the change adding it SHALL tighten the existing groups or revisit the catalog design in its own `design.md`; the per-skill budget SHALL NOT be raised for it.

#### Scenario: Catalog over budget

- **WHEN** a new extension's trigger phrases push the catalog description past 1,024 characters
- **THEN** the description-budget suite fails, naming `formio-extensions`
