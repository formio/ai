# Skill evals

Each directory here is one eval harness: an `evals.json`, a `grade.py` and a `README.md` describing that harness's own add-ons, plus `fixtures/` when its evals start from seeded files. Run outputs go to the gitignored `.eval-artifacts/<harness>/iteration-N/`. Nothing here ships: `plugins/formio-ai/` is what users install, and a grader means nothing there.

| Harness | What it measures |
| --- | --- |
| `skill-routing/` | Which skill a request reaches, from every skill's live description, per install profile |
| `formio-application/` | The app orchestrator: plan, template, import, framework hand-off, extend |
| `formio-form-builder/` | The form builder: a webform, a wizard, and an edit of a saved form |
| `formio-form/` | Embedding: conditional and calculated fields, a form by URL, the hand-off to `formio-react` |
| `formio-resource-planner/` | The planner's Resource Map and `template.json` |
| `formio-angular-resources/` | `formio-angular`'s resources branch |
| `formio-react-resources/` | `formio-react`'s resources branch |

## The format

Every `evals.json` validates against [`evals.schema.json`](./evals.schema.json), which has two shapes.

- **The routing file** (`skill-routing/evals.json`): prompts with an `id`, an optional workspace `context`, the `expected_skill`, and optional `also_accept`, `must_not` and per-profile `profiles` overrides. See its README.
- **A functional file**: `skill-creator`'s shape (`skill_name`, and `evals` of `id`, `name`, `prompt`, `expected_output`, optional `files`), so its aggregator and viewer read the results unchanged. Three optional fields drive the runner:
  - `fixture`: a directory under the harness's `fixtures/`, copied into the workspace before the run. Symbolic links are followed, so a fixture can reuse another harness's seed.
  - `turns`: follow-up messages sent in order after the prompt, each resuming the session. This is how an eval answers a gate such as "approve the plan".
  - `requires`: `live-project` for an eval that must read a real Form.io project.
  - `files` (kept from `skill-creator`): input files the prompt names. Each is copied into the workspace at its repository-relative path, so the path in the prompt resolves there.

`pnpm test` checks the schema, unique ids, that each named fixture exists, that every harness has its three files, that every top-level skill has at least three routing prompts that reach it and two that exclude it in each install profile, and that no CI workflow runs an eval.

## Running a harness

Both runners use your own Claude Code login (`claude` on your `PATH`, signed in). The repository holds no model secret and CI runs no model.

```bash
pnpm eval:skills <harness> [--iteration N] [--eval <id> ...] [--arm with|without] [--model <model>] [--concurrency N] [--dry-run]
pnpm eval:routing --profile <profile> [--iteration N] [--batch 8] [--model <model>] [--concurrency N]
```

`--iteration` defaults to one past the highest that exists. `pnpm eval:skills`, for each eval and arm:

1. Seeds a workspace outside the repository (under the system temporary directory, `formio-evals/`), so this repository's `CLAUDE.md` and project settings are not read. It copies the `fixture` and `files` in and writes a `formio.json` naming the run's project.
2. Starts headless Claude Code there with `--strict-mcp-config` and `--setting-sources project`, so your own plugins and servers stay out. The with-skill arm loads the working tree's `plugins/formio-ai/skills/` through `--plugin-dir`, from a copy beside the run's workspaces with the plugin's own server removed; the baseline loads no plugin. Edits inside the workspace are accepted, the Form.io tools are allowed, and other shell commands are refused.
3. Sends the prompt, then each of `turns` with `--resume`.
4. Writes the arm's `outputs/`: `workspace/` (the workspace afterwards, without `node_modules` or the runner's `formio.json`), `transcript.jsonl` (every line the CLI printed), `transcript.md`, and `turn-N.md` (the reply to each message). Beside it, `timing.json` holds the tokens, duration, cost, model, CLI version, commit, whether `plugins/formio-ai/` had uncommitted changes (`uncommitted_skill_changes`), and project.
5. Runs the harness's `grade.py` on the iteration.

The run prints the model, servers, plugins and skills each session reports at its start, so a setting that leaked in is visible. `--dry-run` seeds the workspaces and prints what it would refuse without starting a session.

### No eval writes to a deployment

The only MCP server is this commit's (`plugins/formio-ai/server/`), started with `FORMIO_READ_ONLY=true`, so every tool that writes to a deployment returns `TOOL_DISABLED`. `project_set` is refused too, so nothing lands in your `~/.formio/projects.json`. A skill that tries to save still leaves the call's arguments in the transcript, and the graders read them with [`_lib/transcript.py`](./_lib/transcript.py) (`tool_calls`, `calls_to`, `text_before`).

Without a live project, the workspace names a placeholder project and every tool that reads from a deployment is refused as well, so no call can open a portal login. With `FORMIO_LIVE_TEST_PROJECT` set to a project you can log in to (the same variable `pnpm test:live` uses, see `CONTRIBUTING.md`), the workspace names that project and reads are allowed, using your cached portal login. An eval marked `requires: live-project` runs only then, and only when the workspace resolves to that project; otherwise it is skipped and the run says why.

### Comparing runs

Results vary between runs and between models. Pass `--model` on both sides of a comparison, since without it a session uses whatever model your Claude Code defaults to (each arm's `timing.json` and the routing run's `run.json` record the models that ran). Compare the same model and settings before and after a change, and treat any eval or assertion that passed before and fails after as a regression. Carry baselines forward with `--arm with` when only the skill changed. Aggregate and view with `skill-creator`'s `scripts.aggregate_benchmark` and `eval-viewer/generate_review.py`, as each harness's README shows.

## Adding a harness

Create `packages/skill-tests/evals/<skill>/` with an `evals.json` in the functional shape, a `grade.py` and a `README.md`. A grader maps eval ids to functions of one arm's `outputs/` directory and calls `grade_iteration` from [`_lib/grading.py`](./_lib/grading.py), which writes `run-1/grading.json` per arm in the aggregator's shape.
