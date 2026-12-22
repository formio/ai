## MODIFIED Requirements

### Requirement: Server reads Form.io configuration from environment variables

The server SHALL read `FORMIO_BASE_URL` (optional), `FORMIO_PROJECT_URL` (optional), `FORMIO_API_KEY` (optional), `FORMIO_LOGIN_FORM` (optional), `FORMIO_AUTH_HOST` (optional), `FORMIO_AUTH_PORT` (optional), `FORMIO_AUTH_TIMEOUT` (optional, in seconds), `FORMIO_INSECURE_TLS` (optional), `FORMIO_FORCE_BROWSER` (optional), `FORMIO_READ_ONLY` (optional) and `FORMIO_DISABLED_TOOLS` (optional) from `process.env` and return them as a typed configuration object. The config SHALL include a mutable `jwt` field (initially `undefined`) that is set at runtime after login. Trailing slashes SHALL be stripped from both URLs.

It SHALL NOT read `FORMIO_DEFAULT_PROJECT_URL`, and the configuration object SHALL carry no `defaultProjectUrl` field. There is one project variable. Offering a project separately from setting one existed only because a set project could not be overridden; now that the environment is the weakest source, `FORMIO_PROJECT_URL` suggests without pinning, and a suggestion an agent might act on instead of asking is a liability rather than a convenience.

`baseUrl` SHALL be left undefined when the environment supplies nothing usable rather than defaulted here; resolution decides it last, from the shape of the resolved project URL.

#### Scenario: The offering variable is not read

- **WHEN** `FORMIO_DEFAULT_PROJECT_URL` is set in the environment
- **THEN** `getConfig()` returns a configuration with no `defaultProjectUrl`
- **AND** resolution behaves identically to when the variable is unset

#### Scenario: The defaults do not vary by host

- **WHEN** `FORMIO_PLUGIN_CONTEXT` is set to any value
- **THEN** the returned configuration is identical to when it is unset

#### Scenario: The restriction variables are read

- **WHEN** `FORMIO_READ_ONLY` is `true` and `FORMIO_DISABLED_TOOLS` is `project_import, action_delete`
- **THEN** `getConfig()` returns `readOnly: true` and `disabledTools: ["project_import", "action_delete"]`

#### Scenario: The restriction variables default to off

- **WHEN** neither `FORMIO_READ_ONLY` nor `FORMIO_DISABLED_TOOLS` is set
- **THEN** `getConfig()` returns `readOnly: false` and an empty `disabledTools`
