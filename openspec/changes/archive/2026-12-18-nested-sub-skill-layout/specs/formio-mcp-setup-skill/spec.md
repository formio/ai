## MODIFIED Requirements

### Requirement: Every skill checks for the MCP server before its first tool call

Every `SKILL.md` in the library SHALL carry a preflight section in its **body** — not its frontmatter description, which is bound by the 1,024-character budget — instructing the agent to verify that the Form.io MCP tools are available before making its first Form.io tool call.

The preflight SHALL: name ONE representative tool to look for (`form_list`), asking whether it is callable under whatever name the client exposes it; and direct the agent to the `formio-mcp-setup` skill when it is not. It names one tool rather than four because the server registers its whole tool surface before it authenticates, so `form_list` is callable exactly when the server is connected. `project_get` is the one exception, being newer than the rest of the surface: the section that calls it SHALL route to `formio-mcp-setup` when it is absent, which is how a stale pinned version reaches the upgrade branch.

The preflight SHALL NOT carry a fallback message for the case where `formio-mcp-setup` is itself missing. `npx skills add formio/ai` installs the library as a unit, so a gated skill that is present never has the setup skill absent beside it.

The raw-HTTP prohibition lives in a `##` section of its own beside the preflight, not inside it: it is not a precondition check but a standing rule for the rest of the session. Every gated `SKILL.md` SHALL carry it, and it is the load-bearing part of the pair. `formio-api` documents the entire REST surface, so an agent with no tools and no prohibition will hand-roll requests against a live deployment — a worse outcome than stopping.

Every branch document carries the same preflight as its parent's `SKILL.md`, because a caller can load one without its parent — `formio-application`'s extend path loads a framework skill's `resources/RESOURCES.md` directly — and the suites that enforce the preflight read every `SKILL.md` and every branch document. `formio-mcp-setup/SKILL.md` is the handoff target and is exempt.

Every skill that calls Form.io tools SHALL carry a **second** probe, run after the tools are confirmed present and before the first call that reads from or writes to a deployment: call the `project_get` MCP tool with `cwd` set to the user's working directory.

The skill SHALL NOT shell out to `npx -y @formio/mcp project get` for this. The connected server answers over the open transport with the same resolver every other tool uses, so what it reports is what the next call targets; a subprocess resolves against its own environment rather than the server's, and a binary older than the `project` command ignores the arguments and exits **0 with no output**, reporting success while finding nothing. The CLI subcommands remain for `formio-mcp-setup`, which runs before any tool exists to call.

The skill SHALL branch on the `status` the report carries. On `ok` it SHALL treat the reported URLs as the configuration and SHALL NOT ask the user to confirm or re-supply them. On `not-configured` or `base-url-unresolved` it SHALL:

1. Relay the report's own instruction to the user, asking for the one value it names — the Project URL, or the Base URL for the Project URL it echoes.
2. Record that value the way the report names: the `project_set` tool where this directory's mapping is the record, carried structurally as `remedy`; an edit to the file where a committed `formio.json` holds the project, since the server reads a committed file and never writes one.
3. Call `project_get` again, and repeat if it names the second value.

A call that FAILS OUTRIGHT rather than returning a `status` is a broken record, not an absent one. The skill SHALL relay the error and stop, and SHALL NOT interview: a `project_set` would fail for the same unreported reason and the loop would repeat with the cause never named.

The section that resolves the project — a sibling of the preflight rather than part of it — SHALL carry exactly three things about the URLs themselves, and no more — this is the whole of what the skills library states about them, since no skill document owns the topic any longer:

1. A one-sentence definition of each: the Project URL is the full URL of the Form.io project the app reads and writes; the Base URL is the deployment hosting it. This exists so an agent can name what it is asking for without first provoking an error.
2. The two tools — `project_get` to read, `project_set` to write.
3. The prohibition on editing `~/.formio/projects.json` by any means other than those tools.

That section SHALL NOT restate anything else. It SHALL NOT contain the three-valid-shapes enumeration, plain-language URL descriptions beyond the one-sentence definitions above, example URL values, URL validation rules, a Base-URL derivation table, or a `project get` exit-code table; those live in the server's instructions and error messages, which the agent relays verbatim. It SHALL forbid guessing a base URL and reusing one from another project or an earlier session.

The probe is proactive so the common path does not need a failed tool call to discover a missing configuration. It is not the enforcement, though: the server raises the same messages when something calls a tool without probing, which is what makes an agent with no skills installed behave correctly too.

A skill whose request touches no deployment — an API-reference lookup, a schema question, an SDK question — is NOT required to run the probe before answering. The probe binds deployment-touching calls, so reference use stays free of a configuration round-trip.

`formio-resource-planner` SHALL be exempt from the probe entirely while keeping the tool-availability and raw-HTTP preflight. It calls no MCP tool by design — it writes `template.md` and `template.json` with local filesystem writes and states that stance explicitly — so a probe there checks a precondition it never uses. It is also invoked mid-flow by `formio-application`, whose own preflight has already resolved the configuration, so a probe would be a duplicate prompt in the library's most common path.

The probe requirement binds the **build-time** project mapping only. It SHALL NOT be read as governing the runtime URL configuration of a generated application: `Formio.setBaseUrl` / `Formio.setProjectUrl` calls in `formio-sdk`, `formio-form`, `formio-auth`'s Token Swap reference, and `formio-angular`'s `FormioAppConfig` documentation configure the app the user is building, not this session's mapping, and they legitimately show example URL values. This is the same build-time-versus-runtime boundary the existing conformance suite already guards.

#### Scenario: Every skill carries the preflight

- **WHEN** every `SKILL.md` under `plugins/formio-ai/skills/` is inspected
- **THEN** each body contains a preflight section naming `project_set` and the `formio-mcp-setup` skill

#### Scenario: The HTTP workaround is forbidden, in a section of its own

- **WHEN** any gated `SKILL.md` is inspected
- **THEN** it instructs the agent not to fall back to direct HTTP requests against a Form.io deployment when the MCP tools are missing
- **AND** that instruction sits in its own section rather than inside the preflight

#### Scenario: Every tool-calling skill probes with the project_get tool

- **WHEN** every `SKILL.md` under `plugins/formio-ai/skills/` except `formio-mcp-setup/SKILL.md` and `formio-resource-planner/SKILL.md` is inspected
- **THEN** each preflight instructs calling the `project_get` MCP tool with the user's working directory before the first deployment-touching call
- **AND** none instructs shelling out to the `project get` CLI subcommand to do it
- **AND** each instructs branching on the reported `status` and applying the remedy that report names
- **AND** each forbids guessing a base URL, reusing another project's, or editing `~/.formio/projects.json`

#### Scenario: No skill restates the build-time URL guidance the server owns

- **WHEN** every `SKILL.md` and sibling document under `plugins/formio-ai/skills/` is searched for build-time project-configuration guidance
- **THEN** none enumerates the three valid URL shapes as guidance for configuring this session's project
- **AND** none contains a Base-URL derivation table or a `project get` exit-code table
- **AND** none contains URL validation rules such as scheme checks, trailing-slash stripping, or a project-equals-base sanity check

#### Scenario: Runtime SDK URL documentation survives the sweep

- **WHEN** the same search runs over `formio-sdk`, `formio-form/references/setup.md`, `formio-auth/references/token-swap.md`, and `formio-angular`'s `CONFIG.md` / `AUTH.md` / `formio-angular-resources/references/app-integration.md`
- **THEN** their `Formio.setBaseUrl` and `Formio.setProjectUrl` documentation is unchanged, example URL values included
- **AND** no assertion treats a runtime SDK configuration example as build-time project guidance

#### Scenario: The planner keeps the tools preflight without the probe

- **WHEN** `plugins/formio-ai/skills/formio-resource-planner/SKILL.md` is inspected
- **THEN** it carries the tool-availability check and the raw-HTTP prohibition
- **AND** it does not call `project_get`

#### Scenario: Reference-only work needs no project

- **WHEN** a skill's request is answered entirely from its reference documents, with no deployment call
- **THEN** the preflight does not require running the probe or configuring a project

#### Scenario: Descriptions are untouched

- **WHEN** the frontmatter descriptions are measured after the preflight sections are added
- **THEN** every description is unchanged and still within the 1,024-character budget

#### Scenario: The setup skill exempts itself

- **WHEN** `plugins/formio-ai/skills/formio-mcp-setup/SKILL.md` is inspected
- **THEN** it does not direct the agent to load `formio-mcp-setup`, because it is that skill
