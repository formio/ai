## MODIFIED Requirements

### Requirement: project_import tool is registered with skill-referencing description

The `project_import` tool SHALL be registered on the MCP server with a description that instructs the LLM to use the `formio-resource-planner` skill to construct the template JSON before calling this tool. The description SHALL state what the import replaces — every form it names is updated in place with its actions deleted and recreated from the template, and a template's `access` replaces the project's access lists — and that it is for a first build into a project with no content of its own; later changes are made with the form, role, and action tools. It SHALL NOT describe the import as a merge that does not replace.

#### Scenario: Tool appears in tool listing with skill reference

- **WHEN** the MCP server is initialized with valid configuration
- **THEN** the `project_import` tool is available with an optional `templatePath` string and an optional `template` object
- **AND** the tool description references the `formio-resource-planner` skill

### Requirement: project_import accepts a template object

The `project_import` tool SHALL accept the template either as `templatePath`, the absolute path of a JSON file on the machine the server runs on, or inline as `template`, containing the template JSON object with `title`, `name`, `version`, `roles`, `resources`, `forms`, and `actions` fields. Exactly one of the two SHALL be given. A relative path, a file that cannot be read, or a file that does not hold a JSON object SHALL be refused with `INVALID_ARGUMENT` before any request; the message SHALL name the path and SHALL NOT repeat the file's contents. The tool SHALL wrap the template in `{ "template": ... }` before sending to the API.

#### Scenario: Minimum valid template

- **WHEN** `project_import` is called with `template: { title: "My App", name: "myApp", version: "2.0.0", roles: {}, resources: {}, forms: {}, actions: {} }`
- **THEN** it sends a POST request to `/import` with body `{ "template": <the template object> }`

#### Scenario: Template read from a file

- **WHEN** `project_import` is called with `templatePath` naming a file that holds a valid template
- **THEN** that template is sent to `/import`

#### Scenario: Both or neither

- **WHEN** `project_import` is called with both `templatePath` and `template`, or with neither
- **THEN** it returns `INVALID_ARGUMENT` and sends no request

#### Scenario: A file that is not a template

- **WHEN** `templatePath` names a file that does not hold a JSON object
- **THEN** it returns `INVALID_ARGUMENT` naming the path and none of the file's contents
