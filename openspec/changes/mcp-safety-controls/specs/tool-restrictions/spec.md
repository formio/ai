## ADDED Requirements

### Requirement: Read-only mode refuses every tool that writes to Form.io

When `FORMIO_READ_ONLY` is true (read by the shared boolean parser), the server SHALL refuse every tool whose annotations mark it as writing to a deployment (`readOnlyHint: false` and `openWorldHint: true`). The set SHALL be derived from the annotations, not listed by hand. `project_set`, `project_get` and `server_status`, which touch no deployment, SHALL stay usable, so a read-only server can still be pointed at a project.

#### Scenario: A write tool is refused

- **WHEN** the server runs with `FORMIO_READ_ONLY=true` and `form_create` is called
- **THEN** the call returns a `TOOL_DISABLED` error and no request is made to Form.io

#### Scenario: Reads and local tools still work

- **WHEN** the server runs with `FORMIO_READ_ONLY=true`
- **THEN** `form_list`, `form_get`, `project_export`, `project_get`, `project_set` and `server_status` behave as they do without it

#### Scenario: The write set follows the annotations

- **WHEN** the tools refused in read-only mode are compared with the registered tools annotated `readOnlyHint: false` and `openWorldHint: true`
- **THEN** the two sets are equal, and include `form_create`, `form_update`, `form_publish`, `form_revert`, `role_create`, `role_update`, `action_create`, `action_update`, `action_delete`, `project_import` and `project_tag_create`

### Requirement: The deny-list refuses each named tool

`FORMIO_DISABLED_TOOLS` SHALL be a comma-separated list of tool names; whitespace around each name and empty entries SHALL be ignored, and names SHALL match exactly. The server SHALL refuse every named tool, alongside any tool read-only mode refuses. A name that matches no registered tool SHALL be written to stderr once at startup and reported by `server_status`; the server SHALL still start.

#### Scenario: A named tool is refused

- **WHEN** the server runs with `FORMIO_DISABLED_TOOLS=" project_import , action_delete,"` and `project_import` is called
- **THEN** the call returns a `TOOL_DISABLED` error naming `FORMIO_DISABLED_TOOLS`
- **AND** `action_create` still works

#### Scenario: An unknown name is reported, not ignored

- **WHEN** the server starts with `FORMIO_DISABLED_TOOLS=form_creat`
- **THEN** it starts, writes a warning naming `form_creat` to stderr, and `server_status` lists it under `unknownTools`

### Requirement: A restricted tool stays listed and refuses with a reason

A tool refused by either control SHALL remain in `tools/list` with its description and schemas unchanged, because the skills read a missing Form.io tool as an unconnected server. A call to it SHALL return a `TOOL_DISABLED` error, before any project resolution, login or Form.io request, whose message names the tool and every variable that disabled it, and says the user can change that variable.

#### Scenario: The refusal names its cause

- **WHEN** the server runs with `FORMIO_READ_ONLY=true` and `FORMIO_DISABLED_TOOLS=action_delete`, and `action_delete` is called
- **THEN** the error text starts with `[TOOL_DISABLED] ` and names `action_delete`, `FORMIO_READ_ONLY` and `FORMIO_DISABLED_TOOLS`
- **AND** `_meta["io.form/error"].code` is `TOOL_DISABLED`

#### Scenario: A refusal does not start a login

- **WHEN** no token is cached and a refused tool is called
- **THEN** no browser login is started and no project is resolved

#### Scenario: The tool list is unchanged

- **WHEN** `tools/list` is read with and without both controls set
- **THEN** the two lists are identical

### Requirement: Both controls are off by default

With neither `FORMIO_READ_ONLY` nor `FORMIO_DISABLED_TOOLS` set, or with `FORMIO_READ_ONLY` set to any value the boolean parser reads as false, the server SHALL refuse no tool, and every existing tool test SHALL pass without change.

#### Scenario: Unset means unrestricted

- **WHEN** neither variable is set and each registered tool is called with valid arguments
- **THEN** none returns `TOOL_DISABLED`
