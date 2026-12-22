# Tool-selection eval for the Form.io MCP server

Measures whether a model picks the right Form.io tool for a request, from the server's own `tools/list` and instructions. Run it before and after any change to a tool's name, description or input schema, or to the server instructions. A case that passed before must pass after, on the same models and settings. Outputs live under `<repo-root>/.eval-artifacts/tool-selection/` (gitignored).

The suite runs on your machine with your own API key. No workflow runs it, and the repository holds no model secret. CI checks only that the cases are well formed and cover every tool (`tool-selection-cases.test.ts`).

## What's here

| File | Purpose |
| --- | --- |
| `cases.json` | The cases. `context` is sent before every prompt whose case has none of its own. Each case has an `id`, the `prompt`, an optional `context` that replaces the shared one, `expected` (a `tool` with an optional subset of its `arguments`, or `"none"`) optional `must_not` (tools the call must not be) and optional `reads` (read-only tools the model may call first, each with the result it is answered with). |
| `cases.schema.json` | The schema `cases.json` is checked against. |
| `grade.ts` | The grader: pure functions, tested in `grade.test.ts`. |
| `run.ts` | The runner behind `pnpm eval:tools`. |
| `README.md` | This file. |

## How a case is graded

The runner builds the server in process, as a client would see it, and sends each case to the model with every tool and with the server instructions as the system prompt. It grades the first call that is neither a preflight nor a read the case allows:

- The instructions tell an agent to call `project_get` before anything else, so a leading `project_get` or `server_status` is answered with a resolved project and the model's next call is graded. A case that expects one of those two calls is graded on it.
- The tools' own descriptions tell an agent to read before it writes: `form_get` before `form_update`, `action_type_get` before `action_create`. A case that lists such a tool under `reads` answers it with the result given there and grades the next call, so reading first is allowed and stopping at the read still fails.
- A case passes when that call is the expected tool and its arguments contain every expected argument. Objects match as subsets at every depth; other values must be equal.
- A call named under `must_not` fails the case. So does no call at all, except in a `"none"` case, which passes only when the model answers without a tool.
- A refusal fails the case. The runner sends no fallback model, so every result belongs to the model named.

The runner makes at most four requests per case: the first, and up to three more after answering preflights and reads.

## Running it

```bash
export ANTHROPIC_API_KEY=...   # your own key
pnpm eval:tools                               # claude-sonnet-5-5 and claude-haiku-5-5
pnpm eval:tools --model claude-opus-5-5       # repeat --model for more than one
pnpm eval:tools --case form-get-plain --case form-get-draft
```

Instead of exporting the key, you can put `ANTHROPIC_API_KEY=...` in `.env` at the repository root, which git ignores. An exported key wins over the file. A git worktree has its own root, so it needs its own `.env`.

Without `ANTHROPIC_API_KEY` the runner stops before sending anything. Each run writes `.eval-artifacts/tool-selection/<timestamp>/<model>.json`, holding the model id, the settings, the pass rate and every case's calls and verdict, and prints each failure.

The defaults are a capable model and a small one, because a weak description shows first on the small model. The tools and instructions are sent with prompt caching, so after the first case each request pays mostly for its own prompt.

## The loop

1. On the base commit, run `pnpm eval:tools` and keep the results directory.
2. Make the change.
3. Run it again with the same models.
4. Compare the two runs case by case: no case that passed on the base may fail on the change. Record both pass rates in the change's `design.md`.

Results vary from run to run. A case that fails once on the base and once on the change tells you little; rerun those cases with `--case` before drawing a conclusion.

## Adding cases

Every registered tool needs at least two cases: a plain request, and one near a neighbouring tool, with that tool under `must_not`. A new tool fails the coverage test until it has both. Give a prompt whatever a real request would carry, such as a form path or an `_id`, so its arguments can be checked. A case whose result is ambiguous should be rewritten, not the tool's description, unless the description is shown to be the cause.
