## MODIFIED Requirements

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

### Requirement: Library-wide validation covers every extension

The skill-test helpers SHALL expose an extensions scope enumerating every `plugins/formio-ai-*/skills/**/SKILL.md` and every markdown file beneath them, and SHALL take the core scope from `plugins/formio-ai/skills/`. Every suite that validates the library as a whole — per-skill description budget and `Not for:` clause, Agent Skills conformance, URL terminology, Security-section convention, shared-prose identity and similarity, cross-reference integrity, agent-neutral prose, portable questions, build-time versus run-time rules, retired tool surface, and the MCP server's skill tool-reference scan — SHALL run over core and extension skills alike. The combined core listing budget SHALL remain measured over core skills only.

#### Scenario: A rule broken in an extension fails the suite

- **WHEN** an extension's markdown uses `${FORMIO_PROJECT_URL}` as a substitution slot
- **THEN** the URL-terminology suite fails, naming the extension file

#### Scenario: Enumeration finds extension skills

- **WHEN** the extensions scope is evaluated
- **THEN** it includes `plugins/formio-ai-uag/skills/formio-uag/SKILL.md`
- **AND** the core top-level scope does not
