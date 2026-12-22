## Why

A pre-release review of the skills and the MCP server found build paths that end in a dead end or a wrong result: a project built in the portal has no route to a front end, an unsupported framework is noticed only after the project has changed, creating a form leaves a default Save the change plan does not account for, users holding only a custom role cannot load an imported form, and the React scaffold cannot run beside the planner's files. The MCP server makes an agent write a whole template out as an argument, and answers a wrong Project URL with a bare JSON parser error.

## What Changes

- `project_import` takes `templatePath` as well as `template`.
- A success status with a body that is not Form.io's raises `UPSTREAM_ERROR` naming the URL and likely cause.
- Tool results are unindented JSON.
- `formio-application` checks the framework before planning, has a route for frameworks outside the registry, adopts a project that has no planner files, and reconciles the Save action `form_create` adds.
- The planner grants definition access to every declared role and can plan a change to an existing action.
- No build step instructs a raw HTTP request; project configuration is set in the portal.
- Reference corrections in `formio-api`, `formio-schema`, `formio-react`, `formio-angular` and `formio-uag`.

## Capabilities

### New Capabilities

### Modified Capabilities

- `project-import`, `formio-client`, `tool-output-schemas`: the server changes.
- `formio-application-skill`, `formio-resource-planner-skill`: the skill changes.

## Impact

- `packages/mcp/src/`, the copy under `plugins/formio-ai/server/`, `plugins/formio-ai/skills/`, `plugins/formio-ai-uag/skills/`.
- Clients that parse a tool's text as JSON are unaffected; one that compared it byte for byte sees no indentation.
