## 1. One eval format
<!-- depends_on: none -->

### Red

- [x] 1.1 Write failing test (`packages/skill-tests/src/evals/eval-format.test.ts`): every `evals.json` under `packages/skill-tests/evals/` validates against `evals.schema.json`, with unique ids per file, and every named `fixture` exists under its harness's `fixtures/`
- [x] 1.2 Write failing test: every harness directory holds `evals.json`, `grade.py` and `README.md`, and the harness set includes `formio-application`, `formio-form-builder`, `formio-form` and the existing four
- [x] 1.3 Write failing test: no file under `.github/workflows/` names `eval:skills` or `eval:routing`

### Green

- [x] 1.4 Write `evals.schema.json` (routing shape and functional shape with optional `fixture`, `turns`, `requires`, `files`); add `ajv` as a dev dependency; fix any existing `evals.json` to the documented shape without changing its prompts or expectations
- [x] 1.5 Write `packages/skill-tests/evals/README.md` describing the format and the runners once

### Refactor

- [x] 1.6 Review implementation and refactor as needed

## 2. Trigger and boundary coverage
<!-- depends_on: 1 -->

### Red

- [x] 2.1 Write failing test: for every profile, every top-level skill listed in it is the expected skill (in that profile) of at least three routing prompts and is named under `must_not` by at least two; the failure names each short skill and its counts

### Green

- [x] 2.2 Before adding prompts, snapshot descriptions on the base commit; add prompts until coverage holds (at least `formio-resource-planner`, `formio-api`, `formio-schema`, `formio-sdk`, and the boundary prompts any skill lacks)
- [ ] 2.3 Run the routing eval (with the runner from group 3 once it exists, otherwise by hand) in every profile and record the new prompts' baseline pass rates in design.md

### Refactor

- [x] 2.4 Review implementation and refactor as needed

## 3. The routing runner
<!-- depends_on: 1 -->

### Red

- [x] 3.1 Write failing tests for the runner's pure parts: the routing request built for a batch carries each prompt's `id`, `prompt` and `context` and none of `expected_skill`, `also_accept`, `must_not`, `profiles`; the CLI arguments include `-p`, `--strict-mcp-config` and no `--plugin-dir`; a model answer is parsed into `{id: skill}` and an unparseable one is reported, not dropped

### Green

- [x] 3.2 Implement `scripts/eval-routing.ts` (`--profile`, `--iteration`, `--batch`, `--model`): snapshot via `grade.py descriptions`, batched headless `claude -p` runs, merged `choices.json`, then `grade.py --profile`; add `pnpm eval:routing`
- [x] 3.3 Update the routing README's loop to the runner, keeping the manual steps as the fallback

### Refactor

- [x] 3.4 Review implementation and refactor as needed

## 4. The skill runner
<!-- depends_on: 1 -->

### Red

- [x] 4.1 Write failing tests for the runner's pure parts: the MCP config it writes launches the server from this commit with `FORMIO_READ_ONLY=true`; the with-skill arm's arguments carry `--plugin-dir` to a plugin copy with no `mcpServers`, and the baseline arm carries none; both carry `--strict-mcp-config`, `--setting-sources project` and `--output-format stream-json`; each `turns` entry becomes a `--resume` call in order
- [x] 4.2 Write failing test: an eval with `requires: live-project` is skipped, with the reason, unless `FORMIO_LIVE_TEST_PROJECT` equals the project the workspace resolves to
- [x] 4.3 Write failing test: the runner refuses to start, naming the flag, when `claude --help` lacks a flag it needs

### Green

- [x] 4.4 Implement `scripts/eval-skills.ts` (`<harness>`, `--iteration`, `--eval`, `--arm`, `--model`): seed workspaces outside the repository, build the plugin copy, run and resume headless sessions, save `transcript.jsonl` and `timing.json` (tokens, duration, model, CLI version, commit), then run `grade.py`; print the skills and servers each session reports at start; add `pnpm eval:skills`
- [x] 4.5 Add a shared Python helper the graders use to read the attempted calls (tool name and arguments, including refused ones) from `transcript.jsonl`
- [x] 4.6 Update the three existing harness READMEs: the runner replaces the manual spawn step; their own notes stay

### Refactor

- [x] 4.7 Review implementation and refactor as needed

## 5. Entry-point harnesses
<!-- depends_on: 1, 4 -->

### Red

- [x] 5.1 Write failing test: `formio-application`, `formio-form-builder` and `formio-form` each have at least three evals, including an extend eval (application), a wizard and an edit (form builder), and an embed with conditional logic (form)

### Green

- [x] 5.2 Write the `formio-application` harness: evals (greenfield, Angular-named, extend with a seeded workspace), fixtures, and a grader asserting on the plan, `template.json` and the attempted `project_import`
- [x] 5.3 Write the `formio-form-builder` harness: evals (contact form, three-page wizard, edit of a fixture form marked `live-project`) and a grader asserting on the attempted `form_create` / `form_update` arguments
- [x] 5.4 Write the `formio-form` harness: evals (embed with conditional and calculated fields from inline JSON, embed by URL marked `live-project`, a React workspace fixture handed to `formio-react`) and a grader asserting on the written files and the hand-off
- [ ] 5.5 Run each new harness once with the runner (maintainer's login), with and without the skill, and record the pass rates in design.md

### Refactor

- [x] 5.6 Review implementation and refactor as needed

## 6. Verification
<!-- depends_on: 2, 3, 4, 5 -->

### Red

- [x] 6.1 Confirm the new tests fail on the base commit and pass on the change

### Green

- [x] 6.2 Update the evals section of CLAUDE.md (the format, the two runners, the coverage rule, the new harnesses); run `pnpm test`, `pnpm lint`, `pnpm format:check` and `openspec validate --strict`

### Refactor

- [x] 6.3 Review implementation and refactor as needed
