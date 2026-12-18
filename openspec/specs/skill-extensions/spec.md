# skill-extensions Specification

## Purpose
TBD - created by archiving change separate-uag-extension. Update Purpose after archive.

## Requirements

### Requirement: Each extension is a self-contained plugin directory

Every extension SHALL live at `plugins/formio-ai-<name>/` in this repository, beside the core plugin at `plugins/formio-ai/`, where `<name>` is a short kebab-case product name (`uag`) and the directory name is the extension's plugin name. The directory SHALL contain a `package.json` naming the npm package `@formio/ai-<name>`, a `.claude-plugin/plugin.json`, a `.cursor-plugin/plugin.json` with a `skills` path of `skills`, an Agent Plugins 1.0.0 `plugin.json`, a `README.md`, a `CHANGELOG.md`, a `skills/` directory whose immediate children are the extension's skills, and optionally an `examples/` directory of example prompts for that extension. The plugin `name` in all three manifests SHALL be `formio-ai-<name>`.

#### Scenario: The UAG extension layout

- **WHEN** `plugins/formio-ai-uag/` is inspected
- **THEN** it contains `package.json` with `name` `@formio/ai-uag`, the three manifests each naming `formio-ai-uag`, `README.md`, `CHANGELOG.md`, `skills/formio-uag/SKILL.md`, and `examples/` holding the UAG example prompts
- **AND** the repository root's `examples/agents/` does not hold them

#### Scenario: Top-level entries are an allowlist

- **WHEN** the immediate children of any `plugins/formio-ai-<name>/` are enumerated
- **THEN** every one is in the shipped-surface allowlist for extensions
- **AND** no `evals` directory, `grade.py` or `evals.json` exists anywhere beneath it

### Requirement: An extension declares no MCP server

No extension manifest SHALL declare an `mcpServers` entry, and no extension SHALL ship an `mcp.json`. An extension uses the Form.io MCP server the core library connects; declaring a second one would register the same tools twice under different names in a client that has both installed.

#### Scenario: No server in any extension manifest

- **WHEN** every manifest under `plugins/formio-ai-*/` is parsed
- **THEN** none has an `mcpServers` key
- **AND** no `plugins/formio-ai-*/mcp.json` exists

### Requirement: An extension checks for the core library before anything else it needs from it

Every extension skill SHALL open its preflight with a core check: whether the `formio-mcp-setup` skill is available, under its bare name or a client-namespaced form such as `formio-ai:formio-mcp-setup`. When it is absent, the skill SHALL tell the user the extension needs the Form.io core library, name its install routes (`npx skills add formio/ai`, or the `formio-ai` plugin), and stop before any step that needs a core skill or a Form.io tool; it MAY still answer questions from its own text. When it is present, the skill SHALL continue with the core library's standard preflight unchanged.

The core-check paragraph SHALL be identical in every extension skill, enforced by the shared-prose suite, so each new extension copies one canonical text rather than writing its own.

#### Scenario: Extension installed without core

- **WHEN** an extension skill activates and no `formio-mcp-setup` skill is listed under any name
- **THEN** the agent tells the user to install the core library by one of the named routes
- **AND** makes no Form.io tool call and loads no core skill

#### Scenario: Core present

- **WHEN** an extension skill activates and `formio-mcp-setup` is listed
- **THEN** the agent follows the standard preflight, handing a missing server to `formio-mcp-setup`

#### Scenario: The paragraph is shared

- **WHEN** two extension skills' core-check paragraphs are compared
- **THEN** they are identical

### Requirement: Extensions name core skills, never link to them

Markdown under `plugins/formio-ai-*/skills/` SHALL refer to a core skill by its backticked name (`formio-form-builder`) and SHALL NOT contain a relative link that leaves the extension's own `skills/` directory. A plugin install puts the extension and the core library in separate directories, so a link such as `../formio-api/SKILL.md` resolves in this repository and in a skills-CLI install but not in a plugin install.

#### Scenario: No link escapes the extension

- **WHEN** every relative markdown link under `plugins/formio-ai-*/skills/` is resolved from its file
- **THEN** each target is inside the same extension's `skills/` directory and exists

### Requirement: Core skills name no extension skill

No markdown under `plugins/formio-ai/skills/` other than `plugins/formio-ai/skills/formio-extensions/` SHALL contain the name of any skill shipped by an extension. Core skills hand an extension's domain to `formio-extensions`, which knows whether the extension is installed. A core skill that names an extension's skill sends the agent to a skill that may not exist.

Every contract an extension depends on SHALL be stated generically on the core side: `formio-form-builder`'s edit lane accepts a prepared change from another skill without naming which one, and `formio-application` and `formio-resource-planner` name no extension and no extension-specific action.

#### Scenario: A core skill names an extension skill

- **WHEN** any markdown under `plugins/formio-ai/skills/`, outside `formio-extensions/`, contains `formio-uag`
- **THEN** the core-names-no-extension suite fails, naming the file

#### Scenario: The orchestrator stays unaware

- **WHEN** `formio-application` and `formio-resource-planner` are searched for `formio-uag` and `agentRunTask`
- **THEN** neither appears

### Requirement: Library-wide validation covers every extension

The skill-test helpers SHALL expose an extensions scope enumerating every `plugins/formio-ai-*/skills/**/SKILL.md` and every markdown file beneath them, and SHALL take the core scope from `plugins/formio-ai/skills/`. Every suite that validates the library as a whole — per-skill description budget and `Not for:` clause, Agent Skills conformance, URL terminology, Security-section convention, shared-prose identity and similarity, cross-reference integrity, agent-neutral prose, portable questions, build-time versus run-time rules, retired tool surface, and the MCP server's skill tool-reference scan — SHALL run over core and extension skills alike. The combined core listing budget SHALL remain measured over core skills only.

#### Scenario: A rule broken in an extension fails the suite

- **WHEN** an extension's markdown uses `${FORMIO_PROJECT_URL}` as a substitution slot
- **THEN** the URL-terminology suite fails, naming the extension file

#### Scenario: Enumeration finds extension skills

- **WHEN** the extensions scope is evaluated
- **THEN** it includes `plugins/formio-ai-uag/skills/formio-uag/SKILL.md`
- **AND** the core top-level scope does not

### Requirement: Core orchestrators send an extension's part of a request to the catalog

`formio-application` and `formio-form-builder` SHALL name `formio-extensions` in their descriptions for requests whose forms an AI agent fills in or decides. `formio-application`'s intent step SHALL send any part of a request that no core skill owns to `formio-extensions` before planning, and `formio-form-builder`'s intent step SHALL do the same for a form an AI agent fills in or decides, so a mixed request that reaches an orchestrator first still reaches the extension or its install route. `formio-mcp-setup` SHALL send a request to connect an MCP client to a project's forms for that project's own users to `formio-extensions`, since that is the UAG's MCP endpoint and not this library's server. The orchestrator SHALL name the catalog only, generically: neither it nor `formio-resource-planner` SHALL name an extension's subject or action (the UAG, `agentRunTask`), since an extension puts its own pieces into a first build, and the planner SHALL NOT name the catalog.

#### Scenario: Application with agent triage reaches the orchestrator first

- **WHEN** `formio-application` receives "a help desk where an agent triages every ticket"
- **THEN** its intent step loads `formio-extensions` for the agent triage before planning the data model
