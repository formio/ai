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

The `formio-extensions` description SHALL stay within the 1,024-character per-skill budget as extensions are added. Each registry row's trigger phrase group SHALL be at most 200 characters. When a new row would push the catalog past 1,024 characters, the change adding it SHALL tighten the existing groups or revisit the catalog design in its own `design.md`; the per-skill budget SHALL NOT be raised for it.

#### Scenario: Catalog over budget

- **WHEN** a new extension's trigger phrases push the catalog description past 1,024 characters
- **THEN** the description-budget suite fails, naming `formio-extensions`
