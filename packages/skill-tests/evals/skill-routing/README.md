# Routing eval for the Form.io skill library

Measures which skill a request reaches. Run it before and after any change to a skill's frontmatter `description` or to prose that routes a request from one skill to another; a prompt that passed before must pass after. Outputs live under `<repo-root>/.eval-artifacts/skill-routing/` (gitignored).

## What's here

| File | Purpose |
| --- | --- |
| `evals.json` | Trigger prompts. Each has an `id`, the `prompt`, an optional `context` describing the workspace, the `expected_skill` (a top-level skill under `plugins/formio-ai/skills/`, or `none`), optional `also_accept`, and optional `must_not`. |
| `grade.py` | `descriptions` snapshots every registered skill's live description; the default subcommand grades the recorded choices. |
| `README.md` | This file. |

## What it measures, and what it does not

A run shows a fresh subagent the descriptions a client routes on and asks which skill it would activate. That is the text this repository controls, so the eval catches a description that claims or disclaims the wrong request. It is a proxy: it does not observe a client's own activation, which also weighs the conversation so far.

## Running it

```bash
pnpm eval:routing --profile core
pnpm eval:routing --profile core+uag
pnpm eval:routing --profile core-pressure
```

For one profile, the runner snapshots the descriptions (step 1 below) and routes the prompts in batches of eight through headless Claude Code sessions on your own login (step 2). Each session runs in an empty directory outside the repository, with no plugin, MCP server or built-in tool, and its system prompt holds only the routing rules and the snapshot. It sees each prompt's `id`, `prompt` and `context`, never `expected_skill`, `also_accept`, `must_not` or `profiles`. The runner then writes `choices.json` (step 3) and grades (step 4). A prompt a session left unanswered is listed and graded as a failure, and `run.json` records the CLI version, model and any unanswered prompts. `--iteration N` names the iteration, `--model` the model, `--batch` the batch size. Take the baseline on the base commit with the same `--model`: without it a session uses your Claude Code default, and routing differs between models. `run.json` records the models that ran and the cost. The manual loop below is the fallback, and documents what the runner does.

## The loop

```bash
export N=1
export ITERATION=iteration-$N
python3 packages/skill-tests/evals/skill-routing/grade.py descriptions --profile core
python3 packages/skill-tests/evals/skill-routing/grade.py descriptions --profile core+uag
```

An **install profile** is what the user has installed: `core` lists the core library's top-level skills, and `core+<name>` adds one extension's (`core+uag` adds `formio-uag`). Run every step once per profile; `--profile` defaults to `core`. A prompt's `expected_skill`, `also_accept` and `must_not` hold in every profile unless its `profiles` object overrides them for one — a UAG prompt expects the catalog, `formio-extensions`, under `core` and `formio-uag` under `core+uag`. `core-pressure` is the `core` listing as Claude Code shows it over its listing budget: the catalog and the core skills observed to lose their descriptions first are listed by name only (an empty description), and only prompts whose `profiles` object names `core-pressure` are graded in it. It measures whether a request still reaches an extension when the catalog's own description is not in context; a core skill whose body hands that subject to the catalog is an accepted first stop there. Snapshot it with `grade.py descriptions --profile core-pressure`, and tell its routing subagents that a skill with an empty description is listed by name only.

1. **Snapshot** — the commands above write `.eval-artifacts/skill-routing/iteration-$N/<profile>/descriptions.json` from the skills as they are on disk. Take the baseline snapshot on the base commit before editing any skill.
2. **Route** — spawn `general-purpose` subagents (batches of about eight prompts each are fine). Give each one profile's snapshot file and its prompts with their `context`, and these instructions: for each prompt independently, imagine it is the user's first message in a fresh session in the described workspace, with exactly these skills installed; name the one skill whose description would activate, or `none`; judge only from the descriptions; answer with a JSON object of `{id: skill}`. Do not show a subagent `expected_skill`, `also_accept`, `must_not`, or `profiles`.
3. **Record** — merge each profile's answers into `.eval-artifacts/skill-routing/iteration-$N/<profile>/choices.json`.
4. **Grade** — `python3 packages/skill-tests/evals/skill-routing/grade.py --profile <profile>` writes that profile's `grading.json` and prints its pass rate and each failure.
5. **Compare** — every prompt that passed on the base must pass on the change, in the profile that matches the base's listing. Record the pass rates in the change's `design.md`. A change that moves a skill from the core library into an extension compares the base against the profile that installs that skill, and grades `core` against the catalog.
