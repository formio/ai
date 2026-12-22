## 1. Configuration reads the two controls
<!-- depends_on: none -->

### Red

- [x] 1.1 Write failing tests in the config suite: `getConfig()` returns `readOnly: true` for `FORMIO_READ_ONLY=true` and for `1`, and `readOnly: false` when unset or set to a false value; `FORMIO_DISABLED_TOOLS=" project_import , action_delete,,project_import"` yields `["project_import", "action_delete"]`; unset yields `[]`

### Green

- [x] 1.2 Read `FORMIO_READ_ONLY` with `readBooleanEnv` and parse `FORMIO_DISABLED_TOOLS` (split, trim, drop empties, de-duplicate) in `config.ts`; add `readOnly` and `disabledTools` to `FormioConfig`

### Refactor

- [x] 1.3 Review implementation and refactor as needed

## 2. The server refuses restricted tools
<!-- depends_on: 1 -->

### Red

- [x] 2.1 Write failing test: with `FORMIO_READ_ONLY=true`, the set of refused tools equals the registered tools annotated `readOnlyHint: false` and `openWorldHint: true`, and equals the eleven write tools the shared preflight names
- [x] 2.2 Write failing test: with `FORMIO_READ_ONLY=true`, `form_create` returns `[TOOL_DISABLED] ` text and `_meta["io.form/error"].code` `TOOL_DISABLED`, naming the tool and `FORMIO_READ_ONLY`, with no Form.io request (mocked client not called) and no login started
- [x] 2.3 Write failing test: with `FORMIO_READ_ONLY=true`, `form_list`, `project_get`, `project_set` and `server_status` behave as without it
- [x] 2.4 Write failing test: `FORMIO_DISABLED_TOOLS=project_import` refuses `project_import` naming `FORMIO_DISABLED_TOOLS`, while `action_create` still runs; with both variables, `action_delete`'s refusal names both
- [x] 2.5 Write failing test: `tools/list` is identical with and without both controls set
- [x] 2.6 Write failing test: an unknown name (`form_creat`) lets the server start and writes one stderr warning naming it
- [x] 2.7 Write failing test: with neither variable set, no registered tool returns `TOOL_DISABLED`; add `TOOL_DISABLED` to the error-contract code-set test

### Green

- [x] 2.8 Add `TOOL_DISABLED` to the error code set in `tool-errors.ts`
- [x] 2.9 Add a restrictions module: from the config and each registration's name and annotations, decide whether a tool is refused and why; build the refusal result through the shared error mapper
- [x] 2.10 In `registerAllTools`, install the `registerTool` wrapper before any tool registers, then report unknown deny-list names once on stderr after registration

### Refactor

- [x] 2.11 Review implementation and refactor as needed

## 3. server_status reports the restrictions
<!-- depends_on: 2 -->

### Red

- [x] 3.1 Write failing test: with `FORMIO_READ_ONLY=true` and `FORMIO_DISABLED_TOOLS=project_export,form_creat`, `server_status` returns `restrictions` with `readOnly: true`, `disabledTools` (sorted) holding every write tool plus `project_export`, and `unknownTools: ["form_creat"]`
- [x] 3.2 Write failing test: with neither set, `restrictions` is `{ readOnly: false, disabledTools: [], unknownTools: [] }`; the `tools/list` budget test still passes

### Green

- [x] 3.3 Pass the restrictions object to `registerServerStatusTool`; add `restrictions` to its output schema (no field descriptions) and result

### Refactor

- [x] 3.4 Review implementation and refactor as needed

## 4. Tool-selection suite and its CI checks
<!-- depends_on: none -->

### Red

- [x] 4.1 Write failing test (`tool-selection-cases.test.ts`): `packages/mcp/evals/tool-selection/cases.json` validates against `cases.schema.json`; ids are unique; every `expected` and `must_not` tool is registered; every expected argument is a property of that tool's input schema
- [x] 4.2 Write failing test: every registered tool is expected by at least two cases, and at least one case expects `none`
- [x] 4.3 Write failing test: no file under `.github/workflows/` names `eval:tools` or `ANTHROPIC_API_KEY`
- [x] 4.4 Write failing tests for the grader (pure function): a subset of arguments matches; a `must_not` first call fails; `none` passes only with no tool call; a missing tool call fails a tool case

### Green

- [x] 4.5 Write `cases.schema.json` and `cases.json`: at least two cases per tool (a plain request, and one near a neighbouring tool with that tool under `must_not`), plus `none` cases
- [x] 4.6 Implement the grader and the runner (`run.ts`): an in-process server for `tools/list` and instructions, `@anthropic-ai/sdk` calls per case and model, default models `claude-sonnet-5-5` and `claude-haiku-5-5`, `--model` and `--case` flags, refusal without `ANTHROPIC_API_KEY`, and results with the model id and settings under `.eval-artifacts/tool-selection/<timestamp>/`
- [x] 4.7 Add `pnpm eval:tools` (root and `@formio/mcp`), `@anthropic-ai/sdk` as a dev dependency, and the suite's `README.md` runbook (run before and after any change to a tool's name, description or input schema; no case passing before may fail after)

### Refactor

- [x] 4.8 Review implementation and refactor as needed

## 5. One options reference
<!-- depends_on: 1, 2 -->

### Red

- [x] 5.1 Write failing test: the table in `packages/mcp/README.md`'s environment-variable section has the columns Variable, Type, Default and Description in order, and its variables equal the `FORMIO_*` names read in `src/config.ts`
- [x] 5.2 Write failing test: that section states the resolution order once (`formio.json`, then the mapping, then the environment)
- [x] 5.3 Write failing test: `README.md` has no table row beginning with a `FORMIO_*` variable and links to the package README's options section
- [x] 5.4 Write failing test: the "Restricting what the server can do" subsection lists exactly the registered tools annotated `destructiveHint: true`, and has an entry for Claude Code, Cursor, Codex, the GitHub Copilot CLI and VS Code

### Green

- [x] 5.5 Rewrite the package README's table to the four columns with rows for every variable including the two new ones, and replace the footnote with one precedence paragraph
- [x] 5.6 Write the restrictions subsection: the two controls, the destructive tools, and each client's approval setting, each confirmed against that client's own documentation (and stated as all-or-nothing where that is all a client offers)
- [x] 5.7 Replace the root README's environment-variable table with a link to the package README's section

### Refactor

- [x] 5.8 Review implementation and refactor as needed

## 6. Verification and release
<!-- depends_on: 3, 4, 5 -->

### Red

- [x] 6.1 Run the existing suite with neither control set and confirm no existing test changed to pass

### Green

- [x] 6.2 With the maintainer's own `ANTHROPIC_API_KEY`, run `pnpm eval:tools` once on the finished suite and record each default model's pass rate in this design's Decisions; fix any case that is ambiguous rather than any tool description, unless a description is shown to be the cause
- [x] 6.3 Add a minor changeset for `@formio/mcp` and `@formio/ai`; mention the two controls and `pnpm eval:tools` in CLAUDE.md; run `pnpm test`, `pnpm lint`, `pnpm format:check`, `pnpm check:releases`, `pnpm test:plugin` and `openspec validate --strict`

### Refactor

- [x] 6.4 Review implementation and refactor as needed
