## MODIFIED Requirements

### Requirement: server_status reports the server and the caller's project resolution

The server SHALL register a `server_status` tool, replacing `hello`, taking an optional `cwd`. It SHALL return the server's name and version and, for that `cwd`, the same resolution `project_get` reports (`status`, `projectUrl`, `baseUrl`, their sources). It SHALL make no Form.io request and SHALL succeed when no project is configured, reporting `status: "not-configured"`. It SHALL also report the active tool restrictions as `restrictions`: `readOnly`, the sorted names of every tool refused by either control as `disabledTools`, and any `FORMIO_DISABLED_TOOLS` names that match no tool as `unknownTools`.

#### Scenario: No project configured

- **WHEN** nothing configures a project and `server_status` is called
- **THEN** it succeeds with the server version and `status: "not-configured"`

#### Scenario: A configured directory

- **WHEN** a directory maps `https://examples.form.io` and `server_status` is called with that `cwd`
- **THEN** it reports the server version, `status: "ok"`, and both URLs with their sources
- **AND** no request is made to Form.io

#### Scenario: hello is gone

- **WHEN** the tool list is read
- **THEN** it contains `server_status` and no `hello`

#### Scenario: Restrictions are reported

- **WHEN** the server runs with `FORMIO_READ_ONLY=true` and `FORMIO_DISABLED_TOOLS=project_export,form_creat`
- **THEN** `server_status` reports `restrictions.readOnly: true`
- **AND** `restrictions.disabledTools` lists every write tool and `project_export`
- **AND** `restrictions.unknownTools` is `["form_creat"]`

#### Scenario: No restrictions

- **WHEN** neither restriction variable is set
- **THEN** `server_status` reports `restrictions` with `readOnly: false` and empty `disabledTools` and `unknownTools`
