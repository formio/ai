## MODIFIED Requirements

### Requirement: The catalog body is a registry table

The catalog's body SHALL hold a registry table with one row per published extension and these columns: Extension, Skill, Covers, Skills CLI install, Claude Code install, Cursor install, Codex install, GitHub Copilot install. Rows are data: adding an extension SHALL be a new row plus a trigger phrase group in the description, and no other core skill changes. The table SHALL carry a row only for an extension that exists under `plugins/formio-ai-<name>/` and has been published; a planned extension SHALL NOT have a row, because its trigger phrases would draw requests the core library still owns.

#### Scenario: Registry agrees with the extensions directory

- **WHEN** the registry table is parsed and `plugins/formio-ai-*/skills/*/SKILL.md` is enumerated
- **THEN** every row's Skill names a skill that exists under `plugins/formio-ai-*/skills/`
- **AND** every extension directory has exactly one row

#### Scenario: The UAG row

- **WHEN** the registry is read
- **THEN** a row names skill `formio-uag`, Skills CLI install `npx skills add formio/uag`, and Claude Code install of the `formio-ai-uag` plugin from the `formio` marketplace
- **AND** its Cursor, Codex and GitHub Copilot columns each name the `formio-ai-uag` plugin route for that client, the Codex column sends the Codex IDE extension to the Skills CLI route, and the GitHub Copilot column covers VS Code
- **AND** no column marks a route as not yet live
