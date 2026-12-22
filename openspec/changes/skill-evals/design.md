## Context

Four eval harnesses live under `packages/skill-tests/evals/`:

| Harness | What it grades | Size |
| --- | --- | --- |
| `formio-resource-planner` | the planner | 6 evals |
| `formio-angular-resources` | the Angular resources branch document | 4 evals |
| `formio-react-resources` | the React resources branch document | 5 evals |
| `skill-routing` | which skill a request reaches | 53 prompts across three install profiles |

The three functional harnesses already use `skill-creator`'s `evals.json` shape (`skill_name`, and `evals` of `id`, `name`, `prompt`, `expected_output`, `files`). Each has a `grade.py` that writes `grading.json` per arm, and each shares the `.eval-artifacts/<harness>/iteration-N/eval-<id>-<name>/{with_skill,without_skill}/` layout that `skill-creator`'s aggregator and viewer read.

Every run today is a maintainer spawning subagents by hand and answering the skills' approval gates. That is slow enough that harnesses go unrun, and it is why the routing eval is the only one run on every description change.

The maintainer decided on 2026-12-19:
- Phase 3 governance is narrowed to per-skill evals only.
- Evals run locally on the maintainer's own account. CI runs no model and the repository holds no model secret.

The Claude Code CLI runs headless (`-p`) and supports what a runner needs:
- `--plugin-dir` (load a plugin from a directory);
- `--mcp-config` with `--strict-mcp-config`;
- `--resume <session>` to answer a gate;
- `--output-format stream-json`, which records every tool call;
- `--setting-sources`, to keep the maintainer's own installed plugins out of a run.

## Goals / Non-Goals

**Goals:**

- One documented format that every `evals.json` validates against.
- A floor of trigger and boundary prompts for every skill, enforced as skills are added.
- Functional harnesses for the three entry-point skills.
- One command per harness that runs it end to end, so that running before and after a change is cheap.
- A guarantee that no eval can write to a Form.io deployment.

**Non-Goals:**

- No owners file, review cadence, CODEOWNERS, PR template or issue forms. The maintainer ruled these out.
- No CI model runs, label-triggered or otherwise.
- No functional harness yet for the remaining skills: actions, auth, schema, SDK, API, setup, the extensions catalog and the UAG. The format and runner make adding one a matter of an `evals.json` and a grader.
- No change to any skill's text or description.
- No mutation tests. The spike mentions MongoDB's, and they are a possible follow-up.

## Decisions

**1. Trigger evals stay in the routing suite.**
Whether a skill fires depends on every other skill's description in the same listing. A per-skill trigger file graded alone would pass prompts that a neighbouring skill wins in a real client. So "a trigger eval for every skill" becomes a coverage rule on the one routing suite: at least three prompts that reach the skill, and at least two naming it under `must_not`, in every install profile the skill is listed in (`core` and `core+<extension>`). A prompt reaches a skill in a profile when the skill is its expected skill there or one it also accepts: under `core+uag` every UAG request expects `formio-uag` and accepts the catalog that hands it on, so no prompt expects `formio-extensions` there by design. `core-pressure` is a listing condition graded on a few prompts, not an install profile, so the floor does not apply to it.
- Today's shortfalls are filled with new prompts: `formio-resource-planner` (1), `formio-api`, `formio-schema` and `formio-sdk` (2 each).
- Each new prompt gets a baseline run on the unchanged skills, recorded in this document, before it counts as a regression guard.

**2. One schema, two shapes.**
`evals.schema.json` is a JSON Schema with a `oneOf`:
- the routing shape, as the routing README already documents it;
- the functional shape, which is `skill-creator`'s plus four optional fields:
  - `fixture`: a directory under the harness's `fixtures/`, copied into each arm's workspace;
  - `turns`: follow-up user messages sent in order, which is how an eval answers a gate such as "approve the plan";
  - `requires`: `live-project` for an eval that must read a real project;
  - `files`: kept as `skill-creator` defines it.

Keeping `skill-creator`'s fields means its aggregator and viewer keep working. A test in `packages/skill-tests/src/evals/` validates every file with a JSON Schema validator (`ajv`), added as a dev dependency of `packages/skill-tests`.

**3. The runner drives the Claude Code CLI, not the API.**
- Skills are a client feature: the model sees them only through a client's listing and loading. The CLI is a real client, so a run measures what users get.
- The API alternative would mean re-implementing skill loading.
- The tool-selection suite in `mcp-safety-controls` uses the API because it measures descriptions alone, across models.
- The CLI runs on the maintainer's own Claude Code login, so no key is configured anywhere.

**4. Running one arm.**
`pnpm eval:skills <harness> [--iteration N] [--eval <id>] [--arm with|without] [--model <model>] [--concurrency N] [--dry-run]` does the following for each eval and arm. The runner lives in `packages/skill-tests/src/evals/runner/`, not `scripts/`, so its pure parts are type-checked and tested with the package; the root `package.json` names it.

1. Seeds a workspace under the system temporary directory (`formio-evals/<harness>/iteration-N/eval-<id>-<name>/<arm>/workspace/`), outside the repository, so this repository's `CLAUDE.md` and `.claude/` are not read; `.eval-artifacts/` is inside the repository, so the session cannot run there. It copies the fixture in with every link below it replaced by a copy of its target, so a fixture can reuse another harness's seed and an edit in the workspace never reaches the seed (Node's `cpSync` dereferences only the path it is given, which left a linked `src/` pointing back into the repository), copies each `files` entry to its repository-relative path so the prompt's path resolves, and writes a `formio.json` naming the run's project. After the run the workspace is copied to the arm's `outputs/workspace/`, without `node_modules` or that `formio.json`.
2. Writes an MCP config for `formio-mcp`, launching this commit's vendored server (`plugins/formio-ai/server/stdio.js`) with `FORMIO_READ_ONLY=true`. `FORMIO_DISABLED_TOOLS` also refuses `project_set`, because the runner fixes the workspace's project and a mapping would land in the maintainer's `~/.formio/projects.json`; and, when no live project is set, every tool that reads from a deployment, because a read against the placeholder project would open a portal login. The tool list comes from the same server, imported in-process.
3. Runs `claude -p "<prompt>" --output-format stream-json --verbose --strict-mcp-config --mcp-config <that file> --setting-sources project --permission-mode acceptEdits --allowedTools mcp__formio-mcp Skill Read Glob Grep --append-system-prompt <workspace note>` in the workspace. Edits inside the workspace are accepted and every other tool needing permission, such as a shell command, is refused, since nobody can answer a prompt. The appended note, the same in both arms, maps a prompt's `/tmp/...` directory or "the outputs directory you were given" to the working directory, which the existing harnesses' prompts use.
   - For the with-skill arm it adds `--plugin-dir` (and `--add-dir`, so the skills' reference files can be read) pointing at a copy of `plugins/formio-ai/` — its manifest with `mcpServers` removed, and its `skills/` — so the plugin contributes skills and the config above contributes the only server.
   - `--setting-sources project` keeps the maintainer's user-level plugins, including an installed `formio-ai`, out of both arms.
4. Answers each entry in `turns` with `--resume <session>`.
5. Saves `outputs/transcript.jsonl`, `outputs/transcript.md` and `outputs/turn-N.md` (the reply to each message), and `timing.json` beside `outputs/` with the tokens, duration, cost, model, CLI version, commit and project.
6. Runs the harness's `grade.py`.

`--arm without` and a carried-forward baseline match the existing READMEs' advice that baselines rarely change.

**5. Read-only by construction.**
Every run's server is read-only (`mcp-safety-controls`), so no eval writes to a deployment whatever the skill does.
- A skill that tries to save gets `TOOL_DISABLED`. The transcript keeps the call's arguments: the form JSON `form_create` was given, or the template `project_import` was given. The graders assert on those.
- An eval therefore grades the skill's output without a project to clean up. A test checks that the MCP config the runner writes sets the variable.
- The graders read the attempted calls with a shared helper, `packages/skill-tests/evals/_lib/transcript.py`, and the new harnesses share one grading loop, `_lib/grading.py`.

**6. A live project only where reads are needed.**
- Most entry-point evals need no deployment. The form builder writes the form and tries to save it; the application orchestrator plans, writes a template and tries to import it.
- An eval that must read an existing form, such as `formio-form` embedding a saved form by path, declares `requires: live-project`.
- The runner runs that eval only when `FORMIO_LIVE_TEST_PROJECT` names the project the workspace resolves to. This is the same guard `pnpm test:live` uses, and it uses that suite's cached portal login. Otherwise the runner skips the eval and says why.

**7. The entry-point evals.**
- `formio-application`: a greenfield app, where the plan and `template.json` are graded and the attempted `project_import` happens; an Angular-named build that hands to `formio-angular`; and an extend-an-existing-app eval with a seeded workspace and template. The extend eval is `requires: live-project`: the modify-existing branch checks the project's version with `project_tag_list` before planning, which is a deployment read.
- `formio-form-builder`:
  - a contact form;
  - a three-page wizard, where page structure and validation are graded from the attempted `form_create`;
  - an edit to an existing form, where `form_update` is graded against `form_get`. This one is `requires: live-project` with a fixture form.
- `formio-form`: an embed with a conditional field and a calculated value, from form JSON in the prompt; a framework-agnostic embed by URL (`live-project`); and a React workspace, where the hand-off to `formio-react`'s embed branch is graded.

Assertions follow the existing graders' style: structural checks with evidence printed for each failure. They do not compare text exactly.

**8. The routing runner.**
`scripts/eval-routing.ts --profile <p> [--iteration N] [--batch 8]`:
- runs `grade.py descriptions` to snapshot the listing;
- sends batches of prompts (`id`, `prompt`, `context` only) through `claude -p` in an empty temporary directory, with no plugins, no MCP servers and no built-in tools (`--tools ""`), and a system prompt holding only the routing rules from the README and the snapshot. It asks for the JSON object of `{id: skill}`, and lists any id a session left unanswered rather than dropping it;
- merges the answers into `choices.json` and runs the grader.

A test asserts that the payload the runner builds carries none of the answer fields.

**9. Docs.**
- Each harness README replaces its manual "spawn subagents" step with the runner command and keeps its own notes.
- The evals section of `CLAUDE.md` names the two commands.
- A short `packages/skill-tests/evals/README.md` describes the schema and the runner once.

**10. Routing baseline (2026-12-19).**
Recorded with `pnpm eval:routing` on Claude Code 2.1.353, on this change, whose skill descriptions are identical to the base commit's. The six new prompts are `planner-model-only`, `api-curl-submissions`, `api-form-definition-endpoint`, `sdk-load-submission`, `schema-datagrid-json` and `auth-okta-oidc`; none is graded in `core-pressure`.

| Model | `core` | `core+uag` | `core-pressure` | New prompts |
| --- | --- | --- | --- | --- |
| `claude-opus-5-5` | 59/59 | 59/59 | 14/14 | 6/6 in both install profiles |
| CLI default (`claude-fable-5-2`), two runs of `core+uag` | 59/59 | 58/59, twice | 14/14 | 6/6 in both install profiles |

On the default model, `uag-mixed-helpdesk` ("Build me a help desk where an AI agent triages every incoming ticket and sets its priority.") goes to `formio-application` under `core+uag` in both runs. It is an existing prompt, it passed in the hand-spawned runs of 2026-12-08 against the same descriptions, and it passes on `claude-opus-5-5`. The runner records the models that ran in `run.json`, and the READMEs ask for `--model` so a before-and-after comparison holds the model fixed. The Opus row is the baseline. The Opus runs cost $0.20 (`core`), $0.16 (`core+uag`) and $0.07 (`core-pressure`).

**11. Functional baseline (2026-12-20).**
Recorded with `pnpm eval:skills <harness> --model claude-opus-5-5` on Claude Code 2.1.353, in iteration-2 of each entry-point harness, without `FORMIO_LIVE_TEST_PROJECT`. The three `requires: live-project` evals (`extend-time-entries`, `edit-add-phone`, `embed-by-url`) were skipped and have no baseline yet.

| Harness | Eval | With skill | Without skill |
| --- | --- | --- | --- |
| `formio-application` | `greenfield-equipment-checkout` | 9/9 | 2/9 |
| `formio-application` | `angular-named-build` | 7/7 | 5/7 |
| `formio-form-builder` | `contact-form` | 9/9 | 8/9 |
| `formio-form-builder` | `three-page-wizard` | 9/9 | 8/9 |
| `formio-form` | `embed-conditional-calculated` | 7/7 | 7/7 |
| `formio-form` | `react-workspace-handoff` | 6/6 | 5/6 |

The baseline arm fails where the skill adds a procedure rather than knowledge: it builds without planning or importing, and saves a form without first naming the target project. `embed-conditional-calculated` does not separate the arms on this model, so it guards against a regression rather than measuring the skill. The first run surfaced three harness defects, fixed before these numbers were taken: fixture links reached the workspace as links into the repository (both arms of `react-workspace-handoff` declined to edit through them), `walk_components` failed on a textarea's numeric `rows`, and the `formio-form` grader missed a JSON Logic `calculateValue` or condition whose keys were single-quoted. A dry run also no longer claims an iteration under `.eval-artifacts/`. The twelve sessions cost about $35, of which the two `formio-application` evals were $29.

## Risks / Trade-offs

- [Results differ from run to run] → The rule is the one the routing eval already uses: compare the same model and settings before and after, and no eval passing before may fail after. The runner records the model id, the CLI version and the commit in each arm's `timing.json`.
- [CLI flags change between releases] → The runner checks `claude --version` and the flags it needs on start, and names the missing one. The runner's argument builder is a pure function with tests.
- [User-level settings leak into a run] → `--setting-sources project`, a workspace outside the repository, and `--strict-mcp-config`. The runner prints the skills and servers the session reports at start, so a leak is visible.
- [Read-only changes a skill's path after a refused save] → Graders read only the attempted call and the files written before it. Asking whether the skill recovered sensibly is out of scope for this change.
- [Cost of a full run] → Each eval and arm is one headless session. `--eval` and `--arm` narrow a run, and a carried-forward baseline halves it.

## Migration Plan

- The three existing `evals.json` files gain no new required fields and already matched the functional shape. Their evals gain `turns` (the approval each README told the maintainer to give by hand) and, where the README told the maintainer to copy a seed in, a `fixture`; the planner's change-mode evals get `fixtures/change-task-manager/` and `fixtures/change-crm/`, which link to the baseline `template.md`. Prompts and expectations are unchanged.
- Their graders read the runner's layout as well as the hand-spawned one: the planner's from `outputs/workspace/` when present, the Angular and React graders' Phase A plan from `turn-1.md` when there is no `phase-a-plan.md`. The Angular grader now skips an absent arm, as the React one already did.
- Existing `.eval-artifacts/` iterations are untouched.

## Open Questions

- Whether `--setting-sources project` alone keeps every user-level plugin out of a headless session. This is verified on the first run: the runner prints the skills the session lists, and the README states the result.
