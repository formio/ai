## Context

`@formio/mcp` registers 25 tools in `packages/mcp/src/tools/index.ts`, through `registerAllTools`. Each tool takes its MCP annotations from a preset in `tool-annotations.ts`:

- `reads`: read-only, idempotent.
- `creates`: writes, not idempotent.
- `overwrites` and `removes`: destructive, idempotent.
- `local`: touches only this process and `~/.formio`.

Clients may use these hints to decide what to ask before calling a tool, but nothing on the server limits what a connected agent can call.

Configuration comes from `process.env` in `config.ts` (`getConfig`). Options are documented twice:
- in `packages/mcp/README.md`, with all ten variables;
- in the root `README.md`, with eight of the ten, wording that has drifted from the package README's, and extra example columns.

The 1.0 tool-surface change (`freeze-1-0-tool-surface`, decision 4) removed elicitation from the server. Its reasons were that one behaviour for every client is easier for skills to describe and test, and that the chat is already the channel to the user.

The skills' shared preflight treats missing Form.io tools as a server that is not connected and hands off to `formio-mcp-setup`. Before any write, it states the resolved Project URL and Base URL and lists the eleven tools that write.

Decisions already made with the maintainer (2026-12-19):
- Both controls are off by default.
- There is no confirmation step; each client's own permission prompt does that job.
- The tool-selection suite runs locally with the maintainer's own key, and CI runs no model and holds no model secret.

## Goals / Non-Goals

**Goals:**

- Two server-enforced controls, read-only mode and a deny-list, each tested on and off, with today's behaviour unchanged when neither is set.
- A refusal an agent can relay, with no change to any skill's text.
- A measured, repeatable check that models pick the right tool, covering every tool.
- One options reference that tests keep in step with `config.ts`.

**Non-Goals:**

- No confirmation or elicitation step, and no dry-run mode.
- No allow-list mode, wildcard patterns or per-project restrictions. The deny-list names exact tools.
- No restriction set through `formio.json` or `projects.json`. The person launching the server controls its environment; a file committed to an application does not.
- Not running the tool-selection suite in CI, and not comparing against models from other vendors. The runner is built so another provider can be added later.
- Not moving the options reference to help.form.io. That is Phase 4 (`agent-docs-home`).

## Decisions

**1. Refuse, don't hide.**
A restricted tool stays in `tools/list` and refuses when called with `TOOL_DISABLED`.
- Hiding it was the alternative, and is what MongoDB's read-only mode does. It shortens the tool list, but every tool-calling skill would then read the missing `form_create` as "the MCP server is not connected" and send the user to `formio-mcp-setup` for a server that is connected and working as configured.
- Avoiding that would need a new branch in the shared preflight paragraph, which 15 skills carry word for word.
- The refusal reaches the agent at the moment it tries the call, in a form the error contract already gives every agent. The skills need no change, and the agent tells the user why.
- Cost: a read-only server still advertises write tools, so an agent may plan a write and then be refused. `server_status` reports the restrictions, so a careful agent can check first.

**2. The write set comes from the annotations.**
Read-only mode refuses each tool whose annotations are `readOnlyHint: false` and `openWorldHint: true`, the tools that change a deployment. `project_set` writes only `~/.formio/projects.json` (`local`, `openWorldHint: false`), so it stays usable; otherwise a read-only server could not be pointed at a project. A test checks that the derived set equals the eleven write tools the preflight lists, so a new tool is either covered automatically or fails a test.

**3. One wrapper at registration.**
`registerAllTools` installs a restriction wrapper on the server's `registerTool` before any tool registers.
- The wrapper sees each tool's name and annotations through the SDK's public `registerTool` signature. For a restricted tool it registers a handler that returns the `TOOL_DISABLED` error immediately, before project resolution or login. Unrestricted tools register untouched.
- No tool file changes. The wrapper uses a public method, unlike `stripSchemaDialect`, which reads a private handler table.
- Unknown deny-list names are known once every tool has registered. They are then written to stderr once, and `server_status` reads them from the same restrictions object.

**4. The refusal message.**
The message reads, for example: "[TOOL_DISABLED] form_create is disabled on this server by FORMIO_READ_ONLY. The person who configured the Form.io MCP server can change that variable; this tool cannot run until they do."
- It names every variable that applies.
- It has no `status` or `body`.
- It is written for the agent to relay, and does not suggest a workaround. The skills already forbid hand-rolled HTTP in place of a missing tool, so the refusal and that rule point the same way.

**5. `server_status` gains `restrictions`.**
The new field is `{ readOnly, disabledTools, unknownTools }`, where `disabledTools` is every refused tool, from either control, sorted. Its output schema adds one object with three properties, keeping to the output-field rule from `tool-description-budget` (no field descriptions). The `tools/list` budget test measures the cost, which is under 200 characters.

**6. Parsing the variables.**
- `FORMIO_READ_ONLY` uses the existing `readBooleanEnv`, so `true` and `1` turn it on.
- `FORMIO_DISABLED_TOOLS` is split on commas, trimmed, with empty entries dropped and duplicates removed.
- `getConfig` returns `readOnly` and `disabledTools`, and restrictions are computed from the config once per server.

**7. How the suite is laid out.**
`packages/mcp/evals/tool-selection/` holds `cases.json`, `cases.schema.json`, the runner (`run.ts`) and `README.md`. It sits outside `src/`, so neither the package nor the plugin ships it, and next to the skill-eval harnesses in spirit.
- The CI test (`tool-selection-cases.test.ts`) checks the cases against the schema, the tools registered by an in-process server, and their input schemas.
- The runner:
  - builds an in-process server with an in-memory transport and reads `tools/list` and the instructions, so the models see exactly what clients see;
  - sends each case through `@anthropic-ai/sdk` with the tools and the instructions as the system prompt;
  - grades the first `tool_use` block that is neither a preflight nor a read the case allows. The server instructions tell an agent to call `project_get` before anything else, so a leading `project_get` or `server_status` is answered with a resolved project and the model's next call is graded. A case that expects one of those two calls is graded on it. The tool descriptions also tell an agent to read before some writes, so a case may list read-only tools under `reads`, each with the result it is answered with; the call after them is graded, and a model that stops at the read fails. At most four requests per case.

  `none` passes when the model answers without calling a tool. Expected arguments match as a subset after JSON normalisation. A refusal fails the case, and no fallback model is sent, so every result belongs to the model named.
- Defaults: `claude-sonnet-5-5` and `claude-haiku-5-5`, a capable model and a small one, since a small model is where weak descriptions show first. `--model` repeats, and `--case` filters.
- Recorded on 2026-12-21 with the 54-case suite: `claude-sonnet-5-5` 54/54 and `claude-haiku-5-5` 52/54, which read first in `form-create-not-update` and `form-revert-plain`. Results vary between runs.
- Results go to `.eval-artifacts/tool-selection/<timestamp>/<model>.json`, which is gitignored with the other eval artifacts.

**8. What the cases cover.**
- At least two cases per tool. One is the plain request ("show me the forms in this project"). The other is a request near another tool, with that tool under `must_not`:
  - list against get;
  - `form_update` with `draft` against `form_publish`;
  - `project_export` against `project_tag_create`;
  - `role_update` against `role_create`.
- Cases expecting `none` cover requests the server should not handle, such as editing a local file, or a question the skills answer without a call.
- Prompts give whatever context a real request would carry, such as a form path or an id, so the grader can check arguments where they matter.

**9. The options reference.**
- `packages/mcp/README.md` "Environment variables" becomes the reference. It is the npm page, and is where the root README already points for the server.
- Its table has four columns: Variable, Type, Default, Description.
  - Hosted and self-hosted examples move into the description where they help.
  - The asterisk footnote is replaced by a precedence paragraph stated once.
  - Two rows are added, for `FORMIO_READ_ONLY` and `FORMIO_DISABLED_TOOLS`.
- A "Restricting what the server can do" subsection explains the two controls, lists the destructive tools (taken from the annotations, and checked by a test), and gives each client's way to require approval. Each client's entry is confirmed against that client's own documentation during implementation.
- The root README keeps a one-paragraph pointer.

## Risks / Trade-offs

- [An agent may plan a write on a read-only server] → `server_status` reports the restrictions, and the refusal states its cause. The skills need no change, and an agent that relays the refusal ends the turn correctly.
- [A typo in the deny-list leaves the tool enabled] → The name is reported on stderr and by `server_status`. Refusing to start was rejected: a server that will not start is a worse failure in a client that hides stderr, and the variable restricts rather than grants.
- [A model wrongly answering "no tool" on a refused call] → Refused tools keep their descriptions, so a model's choice is graded the same with or without the controls. The suite runs without restrictions.
- [Model results vary from run to run] → The README asks for the same model and settings before and after a change, and asks that no case passing before fails after, the same rule the routing eval uses. The runner records the model id and settings with each result.
- [Client permission settings change between client releases] → Each client's entry cites the client's own documentation, and the reference says the server's controls are the ones it enforces.
- [The `registerTool` wrapper depends on the SDK's signature] → `registerTool(name, config, callback)` is the SDK's public API. A test registers every tool through the wrapper and asserts each refusal, so a breaking SDK change fails CI.

## Migration Plan

Nothing migrates: both controls are off unless set, and no tool, input or default changes. The changeset is minor for `@formio/mcp` and for `@formio/ai`, which ships the server. Rolling back means unsetting the variables.

## Open Questions

- Whether each client documents a per-tool approval setting for MCP tools. The client guidance records what each client's own documentation states, and says so where a client offers only all-or-nothing approval.
