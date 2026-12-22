## ADDED Requirements

### Requirement: A committed suite maps prompts to the tool calls they should produce

`packages/mcp/evals/tool-selection/cases.json` SHALL hold cases of `id`, `prompt`, optional `context`, `expected` (a tool name and an optional subset of its arguments, or `none` for a prompt that should call no tool), optional `must_not` (tool names) and optional `reads` (read-only tools the model may call before the expected one, each with the result it is answered with). Every registered tool SHALL be expected by at least two cases, and at least one case SHALL expect `none`.

#### Scenario: Every tool is covered

- **WHEN** the registered tools are compared with the cases' `expected` tools
- **THEN** each registered tool is expected by at least two cases

#### Scenario: Cases name only what exists

- **WHEN** every case is read
- **THEN** each `expected` and `must_not` tool is registered, each expected argument is a property of that tool's input schema, and every `id` is unique

### Requirement: A local runner grades the cases against real models

`pnpm eval:tools` SHALL send each case's prompt to each requested model with the server's own `tools/list` and instructions, taken from an in-process server, and grade the model's first tool call that is neither a preflight nor listed in the case's `reads` against `expected` and `must_not`. It SHALL run two models by default, with `--model` to choose others, and write each model's results and pass rate under `.eval-artifacts/tool-selection/`.

#### Scenario: The grader matches a subset of arguments

- **WHEN** a case expects `form_get` with `{ "formIdOrPath": "contact" }` and the model calls `form_get` with `{ "formIdOrPath": "contact", "cwd": "/app" }`
- **THEN** the case passes

#### Scenario: A read before the expected write

- **WHEN** a case expects `form_update`, lists `form_get` under `reads`, and the model calls `form_get`
- **THEN** the runner answers with the result the case gives and grades the model's next call, and the case fails if no `form_update` follows

#### Scenario: A forbidden tool fails the case

- **WHEN** a case lists `form_update` under `must_not` and the model's first call is `form_update`
- **THEN** the case fails

### Requirement: The runner uses the maintainer's own key

`pnpm eval:tools` SHALL read `ANTHROPIC_API_KEY` from the environment or, when it is not set there, from the git-ignored `.env` at the repository root, and refuse to start without one.

#### Scenario: Missing key

- **WHEN** `pnpm eval:tools` runs with `ANTHROPIC_API_KEY` in neither the environment nor `.env`
- **THEN** it exits non-zero naming the variable, before any request

### Requirement: CI runs no model and holds no model secret

No workflow SHALL run the runner or reference a model API key; CI SHALL only check the suite's shape and coverage. The suite's README SHALL say to run it before and after any change to a tool's name, description or input schema, and that no case passing before may fail after.

#### Scenario: Workflows stay model-free

- **WHEN** every file under `.github/workflows/` is searched
- **THEN** none names `eval:tools` or `ANTHROPIC_API_KEY`
