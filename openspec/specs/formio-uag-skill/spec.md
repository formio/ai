# formio-uag-skill Specification

## Purpose
TBD - created by archiving change add-formio-uag-skill. Update Purpose after archive.

## Requirements

### Requirement: formio-uag skill exists with a router and ten references

The UAG extension SHALL contain `plugins/formio-ai-uag/skills/formio-uag/SKILL.md` with frontmatter `name: formio-uag`, and a `references/` directory holding exactly `patterns-and-licensing.md`, `tasks.md`, `form-properties.md`, `workflows.md`, `agent-api.md`, `uag-js.md`, `chat-widget.md`, `mcp-clients.md`, `ai-document.md`, `deployment.md` and `troubleshooting.md`, none with frontmatter, each linked from `SKILL.md`. No `plugins/formio-ai/skills/formio-uag/` SHALL exist. The description SHALL follow the three-clause template, and its `Not for:` clause SHALL name `formio-form-builder`, `formio-form`, `formio-application`, `formio-actions`, `formio-auth` and `formio-mcp-setup`. Every mention of a core skill SHALL be its backticked name, never a relative link.

#### Scenario: Layout

- **WHEN** the skill directory is inspected
- **THEN** `SKILL.md` and the eleven references exist, are non-empty, carry no frontmatter, and every reference is linked from `SKILL.md`
- **AND** `plugins/formio-ai/skills/formio-uag/` does not exist

#### Scenario: Core skills by name

- **WHEN** every markdown file under `plugins/formio-ai-uag/skills/formio-uag/` is searched for a link into `../formio-`
- **THEN** none is found

### Requirement: formio-uag documents every property the UAG reads

`references/form-properties.md` SHALL document the `uag` tag and every custom property UAG 2.0 reads: `uagAnonymous`, `uagChat`, `uagChatInstructions`, `uag`, `uagField`, `uagContext`, `uagTools`, `uagEngine`, `uagThreshold`, `uagUncertainBand`, `uagOptionDescriptions`, `uagScale`, `uagOrderCheck`, `uagConfidenceField`, `uagAuthoritative` and `uagAgentDecides`.

#### Scenario: A property is documented

- **WHEN** `form-properties.md` is read
- **THEN** it contains each property name in backticks and `"tags": ["uag"]`

### Requirement: formio-uag stays within the library's build-time guardrails

`SKILL.md` SHALL carry the extension core check followed by the shared preflight, a `## Security` section, and SHALL route form writes through `formio-form-builder`'s edit lane. It SHALL state that `action_create` refuses `agentRunTask` and name the routes that add it. It SHALL define the UAG URL as a value the user supplies, never recorded with `project_set`. No HTML sample in the skill SHALL carry a project or admin key.

#### Scenario: Run task is not sent to action_create

- **WHEN** an agent reaches the step that adds "Agent: Run task"
- **THEN** the skill tells it not to call `action_create` and offers a template, a connected portal stage, a module template, or Form.io's action API run by the user

#### Scenario: UAG 2.0 is still a release candidate

- **WHEN** the skill writes an `@formio/uag*` package, a `formio/uag*` image or a jsDelivr URL
- **THEN** it pins the exact version npm's `latest` dist-tag names when that is a 2.x release that is not a prerelease, falls back to the highest 2.x when `latest` is a later major, and never writes a range, an untagged image, or a release-candidate version (UAG 2.0 has left the release-candidate channel; the scenario keeps its name so the archive replaces it rather than dropping it)

#### Scenario: A first build carries agents

- **WHEN** the user wants a new application whose forms carry agents and the target project has no content
- **THEN** the skill runs `formio-resource-planner`, adds the UAG's tags, tasks and `agentRunTask` actions to the unimported `template.json` and `template.md` behind its own approval gate, and hands the pair to `formio-application`, whose skill text names neither the UAG nor `agentRunTask`

#### Scenario: Installed without the core library

- **WHEN** `formio-uag` activates and `formio-mcp-setup` is not listed under any name
- **THEN** the agent tells the user to install the Form.io core library and makes no Form.io tool call
