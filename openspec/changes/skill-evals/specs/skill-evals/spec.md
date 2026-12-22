## ADDED Requirements

### Requirement: Every evals.json follows one schema

`packages/skill-tests/evals/evals.schema.json` SHALL define the routing file (trigger prompts) and the functional file: `skill_name`, and `evals` of `id`, `name`, `prompt`, `expected_output`, and optional `files`, `fixture`, `turns` (follow-up user messages, in order) and `requires` (`live-project`). Every `evals.json` under `packages/skill-tests/evals/` SHALL validate against it.

#### Scenario: Every file validates

- **WHEN** each `evals.json` under `packages/skill-tests/evals/` is checked against the schema
- **THEN** every one is valid, with unique `id` values within its file

#### Scenario: A named fixture exists

- **WHEN** an eval names a `fixture`
- **THEN** that directory exists under its harness's `fixtures/`

### Requirement: Each harness is complete

Each directory under `packages/skill-tests/evals/` SHALL hold `evals.json`, a `grade.py`, and a `README.md` describing the harness's own add-ons. Harnesses SHALL exist for `formio-resource-planner`, `formio-angular-resources`, `formio-react-resources`, `formio-application`, `formio-form-builder` and `formio-form`, and for `skill-routing`.

#### Scenario: The entry points have harnesses

- **WHEN** the harness directories are listed
- **THEN** `formio-application`, `formio-form-builder` and `formio-form` are present, each with `evals.json`, `grade.py` and `README.md`

### Requirement: The entry-point harnesses measure the skill's output

Each new functional harness SHALL hold at least three evals with a with-skill and a without-skill arm. Its grader SHALL assert on what the skill produced, from the workspace files and from the arguments of the tool calls it made. `formio-application` SHALL include an extend-an-existing-app eval, `formio-form-builder` a wizard and an edit, and `formio-form` an embed with conditional logic.

#### Scenario: Each entry point has its cases

- **WHEN** the three harnesses' `evals.json` files are read
- **THEN** each has at least three evals, and the named cases are present

### Requirement: A local runner runs a harness end to end

`pnpm eval:skills <harness>` SHALL, for each eval and arm:
- seed a workspace outside the repository, and keep a copy of it afterwards under `.eval-artifacts/<harness>/iteration-N/`;
- run the Claude Code CLI headless, with the plugin built from this commit for the with-skill arm and none for the baseline;
- send each follow-up turn in order;
- record timing;
- run the harness's grader.

It SHALL use the maintainer's own Claude Code login and start the MCP server with `FORMIO_READ_ONLY=true`.

#### Scenario: No eval can write to a deployment

- **WHEN** the runner launches a run
- **THEN** the MCP server it configures has `FORMIO_READ_ONLY=true`

#### Scenario: A live-project eval is guarded

- **WHEN** an eval with `requires: live-project` runs and the resolved Project URL is not `FORMIO_LIVE_TEST_PROJECT`
- **THEN** the runner skips that eval and says why

### Requirement: CI checks evals without running a model

CI SHALL run the schema, harness and coverage checks, and no workflow SHALL run `eval:skills` or `eval:routing`.

#### Scenario: Workflows stay model-free

- **WHEN** every file under `.github/workflows/` is searched
- **THEN** none names `eval:skills` or `eval:routing`
