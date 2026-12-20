## ADDED Requirements

### Requirement: Every skill has trigger and boundary prompts

The routing eval SHALL hold, for every top-level skill in every install profile (`core` and each `core+<extension>`), at least three prompts that reach that skill in that profile — as its expected skill or one it also accepts — and at least two prompts that list it under `must_not`. A test SHALL enforce it from the skills on disk, so a new skill fails until it has its prompts.

#### Scenario: Coverage holds for every skill

- **WHEN** the top-level skills of each profile are compared with the routing prompts
- **THEN** each skill is reached by at least three prompts and named under `must_not` by at least two

#### Scenario: A new skill without prompts fails

- **WHEN** a top-level skill exists with no routing prompts
- **THEN** the coverage test fails naming that skill

### Requirement: A local runner replaces hand-spawned routing subagents

`pnpm eval:routing --profile <profile>` SHALL snapshot the descriptions, route the prompts in batches through the Claude Code CLI headless, judging only from the snapshot and without seeing the expected answers, write `choices.json`, and run the grader. It SHALL use the maintainer's own Claude Code login.

#### Scenario: The runner hides the answers

- **WHEN** the runner builds a routing request
- **THEN** it contains each prompt's `id`, `prompt` and `context`, and no `expected_skill`, `also_accept`, `must_not` or `profiles`
