# formio-extensions-skill Specification

## Purpose
TBD - created by archiving change separate-uag-extension. Update Purpose after archive.

## Requirements

### Requirement: The core library ships an extension catalog skill

The core library SHALL contain `plugins/formio-ai/skills/formio-extensions/SKILL.md` with frontmatter `name: formio-extensions`. Its description SHALL follow the three-clause template: a capability statement saying it covers Form.io capabilities installed separately from the core library, a `Use when` clause carrying one trigger phrase group per published extension, and a `Not for:` clause naming `formio-form-builder`, `formio-form` and `formio-application`. The description SHALL name no extension's skill, so it routes the same whether or not that skill is installed.

#### Scenario: Layout and frontmatter

- **WHEN** `plugins/formio-ai/skills/formio-extensions/SKILL.md` is parsed
- **THEN** its `name` is `formio-extensions` and its description contains `Use when` and `Not for:`

#### Scenario: Every published extension is triggered

- **WHEN** the catalog description is read
- **THEN** it carries trigger phrases for agentic forms with the Universal Agent Gateway — an AI agent filling in, triaging or deciding a form, a chat on a form, prefill from a description, reading uploaded documents, connecting an MCP client to forms, and deploying the UAG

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

### Requirement: The catalog hands off to an installed extension

When the catalog activates, it SHALL first decide which row the request belongs to, then check whether that row's skill is available under its bare name or a client-namespaced form (`formio-ai-uag:formio-uag`). When it is, the agent SHALL load that skill and follow it, and the catalog does nothing further.

#### Scenario: Extension installed

- **WHEN** the user asks to add a chat to a form and `formio-uag` is listed
- **THEN** the agent loads `formio-uag` and follows it

### Requirement: The catalog tells the user how to install a missing extension

When the row's skill is not available, the catalog SHALL tell the user which extension covers the request, give that row's install route for the client in use (and the Skills CLI route for any other client), say that a client may need a reload or new session before the new skill is listed, and wait. The agent SHALL NOT run the install itself. It SHALL NOT attempt the extension's domain from general knowledge — no configuration, properties, deployment files or code for that product — because the extension skill exists to supply facts the agent otherwise gets wrong. Parts of the request that a core skill owns MAY proceed.

If the user declines to install, the agent SHALL say what it cannot do without the extension and offer only the core-owned parts.

#### Scenario: Extension missing

- **WHEN** the user asks to let an AI agent triage every submission and no `formio-uag` is listed
- **THEN** the agent names the UAG extension and its install route for the current client
- **AND** writes no `uag*` property, task, action or UAG deployment file

#### Scenario: Mixed request

- **WHEN** the user asks for a new intake form and an AI agent to score it, and `formio-uag` is not listed
- **THEN** the agent may build the form through `formio-form-builder`
- **AND** hands the scoring part to the install instruction rather than configuring it

### Requirement: The catalog is the only core skill that names install routes for extensions

The no-install-commands suite SHALL exempt `formio-extensions` for extension install routes only, and exempt extension skills for the core library's install routes only, within the core-check paragraph. Every other skill SHALL remain free of install commands.

#### Scenario: Install route outside the catalog

- **WHEN** a core skill other than `formio-mcp-setup` or `formio-extensions` contains `npx skills add`
- **THEN** the suite fails, naming the file
