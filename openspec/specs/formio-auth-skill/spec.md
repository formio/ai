## Purpose

Defines the `formio-auth` skill: its directory and entry point, its three-clause router description, the auth mechanisms it must cover, the layout and terminology its references follow, its MCP Tool Preference section, and its two-way handoff with `formio-resource-planner`.

## Requirements

### Requirement: Skill directory and entry point

The skills library SHALL include a stand-alone skill at `plugins/formio-ai/skills/formio-auth/` whose entry point is `plugins/formio-ai/skills/formio-auth/SKILL.md` containing valid YAML frontmatter with `name: formio-auth` and a non-empty `description`.

#### Scenario: SKILL.md exists and parses

- **WHEN** `plugins/formio-ai/skills/formio-auth/SKILL.md` is parsed
- **THEN** the file SHALL exist and be non-empty
- **AND** its frontmatter SHALL contain `name: formio-auth`
- **AND** its frontmatter SHALL contain a non-empty `description` field

#### Scenario: Reference directory exists

- **WHEN** the skill is inspected
- **THEN** `plugins/formio-ai/skills/formio-auth/references/` SHALL exist as a directory

### Requirement: Activation description uses the three-clause router template

`plugins/formio-ai/skills/formio-auth/SKILL.md`'s `description` SHALL contain three discrete clauses in order: (1) a capability statement, (2) a "Use when the user asks to …" trigger clause, and (3) a "Not for: …" negative-trigger clause that explicitly disambiguates `formio-auth` from `formio-resource-planner`, `formio-application`, `formio-api`, `formio-angular`, and `formio-actions` — with `formio-actions` cited for per-form action JSON mechanics (action settings, priorities, conditions, handler/method combinations), while `formio-auth` keeps the auth architecture (SSO, Token Swap, Custom JWT, JWT/session mechanics, 2FA, RBAC tuning).

#### Scenario: Description contains the trigger clause

- **WHEN** the SKILL.md frontmatter is read
- **THEN** the `description` SHALL contain the phrase `Use when` (case-insensitive)

#### Scenario: Description contains the negative-trigger clause

- **WHEN** the SKILL.md frontmatter is read
- **THEN** the `description` SHALL contain the phrase `Not for` (case-insensitive)
- **AND** the negative-trigger clause SHALL name `formio-resource-planner` and at least one of `formio-application` / `formio-api` / `formio-angular`

#### Scenario: Negative clause names formio-actions

- **WHEN** the SKILL.md frontmatter is read
- **THEN** the `Not for:` clause SHALL name the backtick-delimited `` `formio-actions` `` for per-form action JSON mechanics

### Requirement: Auth-mechanism coverage

The skill SHALL provide a dedicated reference document for each of the following Form.io authentication and authorization mechanisms:

- Resource-backed login (Login Action + Role Assignment Action)
- Login and registration form patterns
- Roles and the eight-permission RBAC matrix (`create_own`, `create_all`, `read_own`, `read_all`, `update_own`, `update_all`, `delete_own`, `delete_all`) across project, form-definition, and submission-data scopes
- Group Assignment Action and field-based resource access (single-level + transitive group access)
- SSO via OIDC / OAuth (with OAuth Role Mapping)
- SSO via SAML (with SAML Role Mapping)
- SSO via LDAP (with LDAP Role Mapping)
- Token Swap (exchanging an external OIDC token for a Form.io JWT)
- Custom JWT (Enterprise / on-prem, signed with `JWT_SECRET`)
- Email-token authentication
- JWT and session mechanics (`x-jwt-token` header, `jti` Session ID, logout semantics, 2FA, reCAPTCHA)

Each topic SHALL be covered by exactly one reference document under `plugins/formio-ai/skills/formio-auth/references/`.

#### Scenario: Required reference docs all exist

- **WHEN** the skill is inspected
- **THEN** the following files SHALL all exist and be non-empty under `plugins/formio-ai/skills/formio-auth/references/`:
  - `resource-auth.md`
  - `login-forms.md`
  - `roles-and-permissions.md`
  - `group-permissions.md`
  - `sso-oidc.md`
  - `sso-saml.md`
  - `sso-ldap.md`
  - `token-swap.md`
  - `custom-jwt.md`
  - `email-auth.md`
  - `jwt-and-sessions.md`

#### Scenario: Reference docs name their topic in a top-level heading

- **WHEN** each reference doc is parsed
- **THEN** the first top-level heading (`#` or `##`) SHALL name the topic covered by the file

### Requirement: Reference docs have no YAML frontmatter

Files under `plugins/formio-ai/skills/formio-auth/references/` SHALL NOT begin with a YAML frontmatter block. Only `SKILL.md` carries frontmatter.

#### Scenario: Reference doc without frontmatter passes

- **WHEN** any `plugins/formio-ai/skills/formio-auth/references/*.md` is parsed
- **THEN** the file SHALL NOT begin with a line equal to `---`

### Requirement: Reference doc section layout

Every reference doc under `plugins/formio-ai/skills/formio-auth/references/` SHALL contain these top-level Markdown headings, in this order:

1. `## Overview`
2. `## When to use this`
3. `## Configuration`
4. `## MCP Tool Preference`
5. `## See also`

#### Scenario: Reference doc layout present

- **WHEN** any reference doc is parsed
- **THEN** the parsed top-level (`##`) headings SHALL include `Overview`, `When to use this`, `Configuration`, `MCP Tool Preference`, and `See also`
- **AND** these headings SHALL appear in the order listed above

### Requirement: MCP Tool Preference names first-party tools

Each reference doc's `## MCP Tool Preference` section SHALL state explicitly which first-party MCP tools (any of `role_create`, `role_list`, `role_update`, `form_create`, `form_get`, `form_list`, `form_update`, `form_publish`, `form_revert`, `form_revision_list`, `form_revision_get`, `action_create`, `action_list`, `action_get`, `action_update`, `action_delete`, `action_type_get`, `action_type_list`, `project_get`, `project_set`, `project_export`, `project_import`) SHOULD be used for the operations the doc covers, OR state explicitly that the configuration MUST be performed via the Form.io project portal because no MCP tool covers it.

#### Scenario: Tool Preference is non-empty and specific

- **WHEN** any reference doc's `## MCP Tool Preference` section is read
- **THEN** the section SHALL be non-empty
- **AND** the section SHALL either name at least one first-party MCP tool from the approved list above, or state explicitly that the operation requires the Form.io project portal

#### Scenario: No retired tool name is approved

- **WHEN** the approved list above is compared with the tools the MCP server registers
- **THEN** every listed name SHALL be a registered tool
- **AND** neither `authenticate` nor `action_types_list` SHALL appear in any `formio-auth` reference

### Requirement: Canonical portal-login JWT paragraph in JWT-aware docs

`plugins/formio-ai/skills/formio-auth/references/jwt-and-sessions.md` and `plugins/formio-ai/skills/formio-auth/references/resource-auth.md` document the end user's JWT, so each SHALL contain the runtime authentication paragraph used by the `formio-api` runtime references (the constant `RUNTIME_AUTH_PARAGRAPH` in `packages/skill-tests/src/library-validation/validate-library.ts`) and SHALL NOT tell application code to obtain its token from the MCP server's portal-login flow. Other reference docs in `formio-auth` MAY link to that paragraph instead of copying it.

#### Scenario: Runtime paragraph present in JWT-aware docs

- **WHEN** `jwt-and-sessions.md` and `resource-auth.md` are read
- **THEN** each file SHALL contain the runtime authentication paragraph verbatim
- **AND** neither SHALL contain the canonical portal-login paragraph

### Requirement: Terminology — baseUrl vs projectUrl

Reference docs under `plugins/formio-ai/skills/formio-auth/references/` SHALL NOT describe the project endpoint using `baseUrl` / `base_url`, and SHALL NOT describe the platform deployment endpoint using `projectUrl` / `project_url`. The canonical mapping is:

- `baseUrl` / `base_url` → `FORMIO_BASE_URL` (platform deployment endpoint)
- `projectUrl` / `project_url` → `FORMIO_PROJECT_URL` (project endpoint)

#### Scenario: baseUrl misuse fails review

- **WHEN** a reference doc contains prose that uses `baseUrl` to describe a project-scoped operation
- **THEN** the doc SHALL be corrected before merge

### Requirement: Cross-skill handoff to formio-resource-planner

Every reference doc under `plugins/formio-ai/skills/formio-auth/references/` SHALL contain a `## See also` section that names `formio-resource-planner` whenever the configuration covered by the doc depends on resources, roles, or forms that the planner is responsible for creating (Resource-backed login, login forms, registration forms, roles and permissions, group permissions). For SSO / Token Swap / Custom JWT / email-token docs the `## See also` section SHALL cross-reference at least one neighboring reference inside `plugins/formio-ai/skills/formio-auth/references/` (for example, `jwt-and-sessions.md`).

#### Scenario: Resource-dependent doc references the planner

- **WHEN** `resource-auth.md`, `login-forms.md`, `roles-and-permissions.md`, or `group-permissions.md` is read
- **THEN** the `## See also` section SHALL name `formio-resource-planner`

#### Scenario: SSO / Token-Swap / Custom-JWT / email-token docs cross-link neighbors

- **WHEN** `sso-oidc.md`, `sso-saml.md`, `sso-ldap.md`, `token-swap.md`, `custom-jwt.md`, or `email-auth.md` is read
- **THEN** the `## See also` section SHALL link to at least one other reference doc in `plugins/formio-ai/skills/formio-auth/references/`

### Requirement: Planner skill emits a handoff to formio-auth

`plugins/formio-ai/skills/formio-resource-planner/SKILL.md` SHALL be updated so that:

- Its `description` includes a "Not for" negative-trigger clause that names SSO (OIDC / SAML / LDAP), Token Swap, Custom JWT, email-token authentication, JWT/session mechanics, and 2FA as topics that route to `formio-auth`.
- Its "Users & Auth" Resource Map section emits an `SSO: <none | OIDC | SAML | LDAP>` field and a `Custom JWT: <yes | no>` field.
- Its narrative includes a "Next steps" pointer naming `formio-auth` whenever the user's requirements include any of: SSO, Token Swap, Custom JWT, email-token auth, JWT customization, 2FA, or RBAC tuning beyond default roles.

The planner's JSON-shape references (`references/template-json.md`) SHALL remain the single source of truth for Login Action, Role Assignment Action, Group Assignment Action, role objects, `access` arrays, `submissionAccess` arrays, and field-based `submissionAccess` on group-reference selects. The `formio-auth` skill SHALL reference those shapes by file path rather than forking them.

#### Scenario: Planner description names the auth handoff

- **WHEN** `plugins/formio-ai/skills/formio-resource-planner/SKILL.md` frontmatter is read
- **THEN** the `description` SHALL contain a "Not for" clause that names `formio-auth` and at least three of: SSO, OIDC, SAML, LDAP, Token Swap, Custom JWT, email token, JWT, 2FA

#### Scenario: Planner Users & Auth emits SSO and Custom JWT fields

- **WHEN** the planner's "Users & Auth" Resource Map template is read
- **THEN** the template SHALL include an `SSO:` field whose value is one of `none | OIDC | SAML | LDAP`
- **AND** the template SHALL include a `Custom JWT:` field whose value is `yes` or `no`

#### Scenario: Planner action JSON shapes remain canonical

- **WHEN** `plugins/formio-ai/skills/formio-resource-planner/references/template-json.md` is read
- **THEN** the Login Action, Role Assignment Action, and Group Assignment Action JSON shapes SHALL remain present and unmodified except for narrative scoping changes that route SSO / Token-Swap / Custom-JWT / email-token questions to `formio-auth`

### Requirement: CLAUDE.md lists formio-auth in the Skills Library section

`CLAUDE.md`'s "Skills Library" section SHALL list `formio-auth` as a peer of `formio-api`, `formio-application`, `formio-resource-planner`, and `formio-angular`, and SHALL describe the planner ↔ auth handoff contract (planner emits roles, login forms, and group joins; `formio-auth` covers SSO, Token Swap, Custom JWT, email-token, and RBAC tuning).

#### Scenario: CLAUDE.md mentions formio-auth

- **WHEN** `CLAUDE.md` is read
- **THEN** the "Skills Library" section SHALL contain the string `formio-auth`
- **AND** the section SHALL describe the planner ↔ auth handoff

### Requirement: Definition of Done — pnpm test, lint, and format pass

After implementation, the change SHALL satisfy the repository's Definition of Done: `pnpm test`, `pnpm lint`, and `pnpm format` SHALL all complete successfully.

#### Scenario: All gates green

- **WHEN** a developer runs `pnpm test`, `pnpm lint`, and `pnpm format` from the repo root
- **THEN** all three commands SHALL exit with status 0

### Requirement: formio-auth MUST state the server's auth behaviour exactly

`formio-auth`'s references SHALL state:

- **Token swap:** a swapped user whose claims match no role mapping holds no role — not Authenticated, not Anonymous; a mapping row with no claim applies to every swapped user.
- **Email token:** the `[[token(<fieldPath>=<resource>[,<resource>…])[,<minutes>]]]` macro is placed in the standard Email action's message; `<fieldPath>` is the field on the searched resource matched against the recipient address, the default lifetime is 120 minutes, it is replaced only in the message body of a single-recipient email, and an unmatched recipient yields `INVALID_TOKEN`. No document in `formio-auth` SHALL call it a separate "Email Authentication" action.
- **Project `_id`:** for Custom JWT, the project `_id` is the `project` field of any form in the project (for example `form_get` on the user resource with `select: "_id,project"`); `project_export` is not a source, because the export omits it.
- **Everyone role:** its id is `000000000000000000000000` (24 zeros).
- **Docs links:** every link to Form.io's documentation carries its host.
- **Persona roles:** the conditional Role Assignment actions a multi-role user resource carries run on create only, by design; changing an existing user's persona is an administrator task.

#### Scenario: Everyone id has 24 zeros

- **WHEN** `roles-and-permissions.md` is read
- **THEN** the Everyone role id it gives is 24 characters long

#### Scenario: Custom JWT does not read _id from export

- **WHEN** `custom-jwt.md` is read
- **THEN** it does not direct the reader to `project_export` for the project `_id`

#### Scenario: Token swap does not grant Authenticated by default

- **WHEN** `token-swap.md` is read
- **THEN** it states that a user matching no mapping holds no role

### Requirement: formio-auth MUST document Self Access without an owner requirement

`references/roles-and-permissions.md` SHALL describe Self Access as the `{ "type": "self" }` entry in a user-type resource's `submissionAccess` (the portal's "Self Access" checkbox), SHALL state that it lets a user signed in as a record of that resource exercise their role's `*_own` permissions on that record whatever the record's `owner` holds, and SHALL state that the record needs a role holding `read_own` / `update_own` from a Role Assignment action — on the user resource itself for records created directly there. It SHALL state that a create needs no `owner` field. It SHALL NOT tell the reader to write the submission's own `_id` into `owner`, and no document in the library SHALL ask for an `owner` value (`''` or `null`) to make Self Access work.

`references/email-auth.md`'s onboarding workflow SHALL name Self Access on the user resource and a Role Assignment action.

#### Scenario: Self Access names the entry, the role, and no owner value

- **WHEN** the "Self Access and user onboarding" section of `roles-and-permissions.md` is read
- **THEN** it contains `{ "type": "self" }`, `update_own`, and Role Assignment
- **AND** it states that a create needs no `owner` field

#### Scenario: Onboarding workflow carries Self Access and a role

- **WHEN** the "Typical user onboarding workflow" section of `email-auth.md` is read
- **THEN** it names Self Access and a Role Assignment action

### Requirement: email-auth.md MUST document password reset and the token lifetime

`plugins/formio-ai/skills/formio-auth/references/email-auth.md` SHALL contain a "Token lifetime" section stating that a number after the macro's closing parenthesis sets the lifetime in minutes (`[[token(data.email=user),30]]`), that the default is 120 minutes, and that the lifetime runs from when the email is sent.

It SHALL contain a "Password reset" section that builds password reset from: Self Access on the user resource (linking to `roles-and-permissions.md`); a request form with one email field, Anonymous `create_own`, an Email action whose **To** is the address typed and whose message carries a link with `[[token(data.email=user)]]`, and no Save Submission action; and a reset page that reads the token with `Formio.pageQuery()`, clears any stored session with `Formio.setToken(null)` (with a user stored, `setToken` resolves it without checking the new token), signs in with `Formio.setToken()`, saves only `data` with the new password to the signed-in user's own record, and then calls `Formio.logout()`. The callback-page example SHALL clear the stored session the same way. It SHALL state that saving a new password ends the user's other sessions and that the logout ends the session the link carries.

The `formio-auth` `SKILL.md` description SHALL name password reset among the auth concerns it covers.

#### Scenario: Reset recipe uses the token and Self Access

- **WHEN** the "Password reset" section of `email-auth.md` is read
- **THEN** it contains `[[token(data.email=user)]]`, `Formio.setToken`, `Formio.logout`, and a link to `roles-and-permissions.md`

#### Scenario: Lifetime is stated

- **WHEN** the "Token lifetime" section of `email-auth.md` is read
- **THEN** it states the 120-minute default and shows a macro with a lifetime number
