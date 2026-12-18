## Purpose

Defines the structure of the consolidated Form.io API skill — one activatable router with per-capability-group reference documents beneath it.
## Requirements
### Requirement: Consolidated Form.io API skill structure

The Form.io API skill library SHALL be implemented as a single activatable skill at `plugins/formio-ai/skills/formio-api/SKILL.md` whose body indexes per-capability-group reference documents stored under `plugins/formio-ai/skills/formio-api/references/<group>.md`.

Reference documents SHALL NOT have YAML frontmatter. Only the router `SKILL.md` carries frontmatter (`name: formio-api`, `description`).

The library SHALL cover these 17 capability groups as reference documents:

- `platform-auth`, `platform-projects`, `platform-teams`, `platform-staging`, `platform-tenants` (platform scope)
- `project-auth`, `project-roles`, `project-forms`, `project-form-revisions`, `project-actions` (project scope)
- `runtime-auth`, `runtime-custom-users`, `runtime-access-control`, `runtime-reports`, `runtime-submissions` (runtime scope)
- `pdf-api` (pdf scope)
- `server-status` (platform scope, unauthenticated)

#### Scenario: Router skill exists with correct frontmatter

- **WHEN** `plugins/formio-ai/skills/formio-api/SKILL.md` is parsed
- **THEN** its frontmatter SHALL contain exactly `name` and `description`
- **AND** `name` SHALL equal `formio-api`

#### Scenario: Every required reference group has a file

- **WHEN** the library is inspected
- **THEN** `plugins/formio-ai/skills/formio-api/references/<group>.md` SHALL exist and be non-empty for every group in `REQUIRED_REFERENCE_GROUPS`

#### Scenario: Reference files have no frontmatter

- **WHEN** any `plugins/formio-ai/skills/formio-api/references/*.md` is parsed
- **THEN** the parsed frontmatter SHALL be empty (the file SHALL NOT begin with `---`)

### Requirement: Runtime references MUST document the requests the default project accepts

`plugins/formio-ai/skills/formio-api/references/runtime-*.md` SHALL document runtime behaviour as the Form.io server implements it:

- Self-registration posts to `{projectUrl}/user/register/submission`, whose Save and Login actions create the user and return the JWT in the `x-jwt-token` response header; `POST {projectUrl}/user/submission` is not presented as registration, because the default project grants Anonymous no create on `user`.
- An expired or revoked token is recognised by HTTP status 440, not by the response text.
- A login locked by the Login action's attempt limit answers 401.
- Validating a submission without saving it uses `?dryrun=1`.
- An action that always runs omits `condition`; no example sends `conjunction: ""`.
- Where a runtime reference documents an endpoint an MCP tool covers (`form_create`, `role_create`, `action_create`), its `## MCP Tool Preference` section names that tool, and its `## Authentication` section states that such a setup request sent by hand carries the portal-login JWT.
- An end user's current-user request is `GET {projectUrl}/current`, the URL the SDK resolves.

#### Scenario: Registration uses the register form

- **WHEN** `runtime-auth.md` is read
- **THEN** its registration endpoint is `POST {projectUrl}/user/register/submission`

#### Scenario: Expiry keys on status

- **WHEN** token expiry handling in `runtime-auth.md` is read
- **THEN** it keys on status 440 and does not key on the text "Session no longer valid"

#### Scenario: No empty conjunction

- **WHEN** every reference under `formio-api` is searched for `"conjunction": ""`
- **THEN** no match is found

### Requirement: Platform references MUST describe PUT and import as the server behaves

- `platform-tenants.md` and `platform-projects.md` SHALL state that a PUT keeps every top-level field the body omits and replaces a sent array or object whole; `platform-projects.md` SHALL add the project PUT's own rules (the `_id` comes from the URL, an omitted `settings.licenseKey` is kept, `billing` is ignored, a body `template` is imported, PATCH answers 405).
- Every import body in `platform-projects.md` and `platform-staging.md` SHALL give `forms` and `resources` as objects keyed by machine name, both present.

#### Scenario: PUT keeps omitted fields

- **WHEN** the PUT sections of `platform-tenants.md` and `platform-projects.md` are read
- **THEN** neither says omitted fields are reset

#### Scenario: Import bodies use objects

- **WHEN** the import examples in `platform-projects.md` and `platform-staging.md` are parsed
- **THEN** `forms` and `resources` are objects, not arrays

### Requirement: The router and revision reference MUST describe the tools as registered

`formio-api/SKILL.md`'s preferred-tool list SHALL name every tool the MCP server registers that reaches a deployment, plus `project_get` and `project_set`. `project-form-revisions.md` SHALL describe `form_update`'s draft save as refusing a changed non-draft field, `form_revert` as refusing the draft version, and `form_create`'s note as optional. `formio-form-builder/SAVE.md` SHALL NOT claim that `form_create` validates a form against `formio-schema`'s conventions, and SHALL name every field the tool's input schema checks.

#### Scenario: Router names every tool

- **WHEN** the preferred-tool list in `formio-api/SKILL.md` is compared with the server's registered tools
- **THEN** every registered tool except `server_status` is named

#### Scenario: Draft save is described as refusing

- **WHEN** the draft-save text in `project-form-revisions.md` is read
- **THEN** it states that a changed non-draft field is refused, not ignored

### Requirement: platform-staging.md documents versions and deploy as the server implements them

`plugins/formio-ai/skills/formio-api/references/platform-staging.md` SHALL document that version tags are shared across a project family, that `POST {projectUrl}/tag` snapshots the project's current export when no `template` is sent and sets the project's `tag`, that `GET {projectUrl}/tag/current` reports a project's current version, that `POST {projectUrl}/deploy` accepts `{ type: 'tag', tag }` as well as `{ type: 'template', template }` and runs the project importer, and that its MCP Tool Preference names `project_tag_list`, `project_tag_create`, and `project_export` with `tag`. It SHALL NOT claim a 409 for a protected stage.

#### Scenario: No 409 claim

- **WHEN** `platform-staging.md` is searched for `409`
- **THEN** no match is found

#### Scenario: Version tools named

- **WHEN** its `## MCP Tool Preference` section is read
- **THEN** it names `project_tag_list` and `project_tag_create`

