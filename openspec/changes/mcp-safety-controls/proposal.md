## Why

Users have no way to limit what the Form.io MCP server can do. A team that wants an agent to read a production project, or that never wants `project_import` or `action_delete` available, can only rely on each client's permission prompts, which differ by client and are easy to approve by habit. Three more gaps close in the same change:

- No test measures whether a model picks the right tool for a request.
- The server's options are documented in two diverging tables. The root README's copy is missing two of the variables the server reads.
- Nothing tells users how their client's own permission prompt guards the tools annotated as destructive.

This is Phase 3 of the MongoDB-alignment plan (spike gaps G10, G11 and G12).

## What Changes

- **Read-only mode.** `FORMIO_READ_ONLY` makes the server refuse every tool that writes to a Form.io deployment. The tools that only touch local state stay available: `project_set`, `project_get` and `server_status`.
- **Tool deny-list.** `FORMIO_DISABLED_TOOLS`, a comma-separated list of tool names, makes the server refuse each named tool. Names that match no tool are reported, not silently ignored.
- **One refusal, both controls.**
  - A restricted tool stays listed. A call to it returns a new `TOOL_DISABLED` error code, whose message names the tool and the variable that disabled it, so the agent can relay the reason.
  - A listed tool matters for effectiveness: the skills treat a missing Form.io tool as an unconnected server and send the user to `formio-mcp-setup`. A refusal avoids that misroute without changing any skill's text.
- **Both controls are off by default.** With neither variable set, the server behaves exactly as today, and the existing tests pass unchanged.
- **`server_status` reports the restrictions.** It returns whether read-only mode is on, which tools are disabled, and any names in the deny-list that matched no tool. An agent can then explain a refusal before it happens.
- **No confirmation step.** The server does not ask the user before a destructive call. The 1.0 tool surface removed elicitation so that every client follows one path, and this change keeps that.
  - Instead, the options reference explains, for each supported client, how to make its permission prompt cover the tools annotated `destructiveHint: true`.
- **A tool-selection accuracy suite.** A committed set of prompts, each with the tool calls it should produce, covers every registered tool.
  - A local runner sends each prompt, with the server's real `tools/list`, to one or more models and grades the first tool call. It uses the maintainer's own API key, so the repository holds no model secret and CI runs no model.
  - CI only checks that the suite is well formed and covers every tool.
- **One options reference.** `packages/mcp/README.md`, the npm page, holds the only table of server options. It gives each option's variable, type, default and description, and states once the order in which the project is resolved. The root README links to it instead of keeping its own copy, and a test checks the table against every variable the server reads.

## Capabilities

### New Capabilities

- `tool-restrictions`: read-only mode and the tool deny-list — which tools each control covers, the refusal they produce, how unknown names are reported, and that both default to off.
- `tool-selection-evals`: the prompt-to-tool-call suite, its committed format, the local multi-model runner, and the CI checks for coverage and shape.
- `server-options-reference`: the single options table, its required columns, the stated precedence, the guidance on client permission prompts, and the test that keeps the table in step with the configuration the server reads.

### Modified Capabilities

- `server-config`: the server also reads `FORMIO_READ_ONLY` and `FORMIO_DISABLED_TOOLS`.
- `server-status`: `server_status` reports the active restrictions.
- `tool-error-contract`: the fixed code set gains `TOOL_DISABLED`.

## Impact

- **Code:**
  - `packages/mcp/src/config.ts` reads the two variables.
  - A new restriction module in `packages/mcp/src/` decides, from each tool's annotations, which tools are restricted.
  - `packages/mcp/src/tools/index.ts` applies the restrictions when it registers tools.
  - `server_status` reports them.
  - `tool-errors.ts` gains the new code.
- **Tool surface:** no tool is added, removed or renamed, and no input changes. `server_status`'s output gains one object, which counts against the `tools/list` budget (about 4,400 characters of headroom).
- **Tests:** new tests cover each control on and off and the suite's coverage. Existing tests run unchanged.
- **Docs:**
  - `packages/mcp/README.md` holds the only options table, plus the guidance on client permission prompts.
  - `README.md`'s environment-variable table is replaced by a link.
- **Evals:** a new `packages/mcp/evals/tool-selection/` holds the cases, the runner and a README runbook. It adds `@anthropic-ai/sdk` as a dev dependency.
- **Skills:** no skill text changes, so the routing eval is not affected.
- **Release:** a minor changeset for `@formio/mcp`, and for `@formio/ai`, which ships the server.
