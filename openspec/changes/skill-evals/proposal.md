## Why

Only three of the fourteen skills have an eval harness of their own, and the three entry points users meet first (`formio-application`, `formio-form-builder` and `formio-form`) have none. A change to any of them can quietly make the skill worse, and nothing would measure it.

The library-wide routing eval is strong, but its coverage is uneven: `formio-resource-planner` has one prompt and `formio-extensions` has fourteen. Every eval is also run by hand-spawning subagents, which makes running one before and after a change expensive enough to skip.

This is the per-skill evals part of Phase 3 (spike gap G9). The maintainer has ruled out the rest of the spike's governance items.

## What Changes

- **One eval format.** `packages/skill-tests/evals/evals.schema.json` describes the two kinds of `evals.json` the library keeps:
  - the routing file, of trigger prompts;
  - a per-skill functional file. This is the format `skill-creator` reads, extended with:
    - the follow-up turns a gated skill needs;
    - a fixture to seed the workspace from;
    - whether the eval needs a live Form.io project.

  The three existing harnesses move to it unchanged in substance, and a test validates every `evals.json`.
- **Trigger and boundary prompts for every skill.** The routing eval stays the single trigger suite, because whether a skill fires is relative to the others. A coverage test requires every top-level skill, including each extension skill in its install profile, to have:
  - at least three prompts that should reach it;
  - at least two prompts that name it under `must_not`.

  Prompts are added where a skill falls short.
- **Functional evals for the three entry points.** New harnesses for `formio-application`, `formio-form-builder` and `formio-form` follow the existing layout: `evals.json`, `grade.py` for structural assertions, `README.md`, and fixtures. Each eval has a with-skill and a without-skill arm.
- **A local runner.** `pnpm eval:skills <harness>` replaces the hand-spawned subagents. It runs each eval and arm through the Claude Code CLI in headless mode:
  - in a seeded workspace;
  - with the plugin built from this commit, or none for the baseline;
  - answering each approval gate from the eval's follow-up turns;
  - then running the harness's grader.

  `pnpm eval:routing --profile <profile>` does the same for the routing eval. Both use the maintainer's own Claude Code login, so the repository holds no secret and CI runs no model.
- **CI checks shape and coverage only.** Schema validity, trigger coverage, and every harness having a `README.md` and a grader. No workflow runs an eval.

## Capabilities

### New Capabilities

- `skill-evals`: the shared eval format, the functional harnesses (the existing three plus the three entry points), the local runner, and the CI shape checks.

### Modified Capabilities

- `skill-routing-evals`: every top-level skill has a minimum of trigger and boundary prompts, and the routing eval has a local runner in place of hand-spawned subagents.

## Impact

- **New:**
  - `packages/skill-tests/evals/evals.schema.json`;
  - harnesses under `packages/skill-tests/evals/formio-application/`, `formio-form-builder/` and `formio-form/`;
  - the runners (`packages/skill-tests/src/evals/runner/`) and the graders' shared helpers (`packages/skill-tests/evals/_lib/`);
  - `pnpm eval:skills` and `pnpm eval:routing`;
  - tests in `packages/skill-tests/src/evals/`.
- **Changed:**
  - the three existing harnesses' `evals.json` (each eval gains the `turns` and `fixture` the README told the maintainer to supply by hand), graders (they also read the runner's output layout) and READMEs (the runner replaces the manual spawn step);
  - the routing `evals.json` (new prompts) and its README;
  - the evals section of `CLAUDE.md`.
- **Skills:** no skill text changes. Adding routing prompts changes no description, and the new prompts get a recorded baseline.
- **Depends on `mcp-safety-controls`:** the functional runs start the server read-only, so an eval can never write to a deployment. The grader then reads the form or template a skill tried to save from the refused call's arguments.
- **Release:** nothing ships. `packages/skill-tests` is not published, so no changeset is needed.
