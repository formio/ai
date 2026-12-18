## 1. Baseline
<!-- depends_on: none -->

### Red

- [x] 1.1 On the base commit, take the routing snapshots (`grade.py descriptions --profile core`, `--profile core+uag`, `--profile core-pressure`) into `.eval-artifacts/skill-routing/iteration-base/`

### Green

- [x] 1.2 On the base commit, save each of the four sub-skills' `SKILL.md` body (frontmatter stripped) and a sha256 listing of their `references/` to `.eval-artifacts/nested-sub-skill-layout/`
- [x] 1.3 Record every tracked file that names `formio-angular-form`, `formio-angular-resources`, `formio-react-form` or `formio-react-resources`, outside `openspec/changes/archive/` and `CHANGELOG.md` files, as the list the change must clear or justify

### Refactor

- [x] 1.4 Review implementation and refactor as needed

## 2. Branch-document layout
<!-- depends_on: 1 -->

### Red

- [x] 2.1 Write failing test `packages/skill-tests/src/skill-descriptions/branch-documents.test.ts`: no `SKILL.md` below a top-level skill directory in any skills root (naming the path); `formio-angular/` and `formio-react/` each hold `embed/EMBED.md` and `resources/RESOURCES.md` without frontmatter; each parent `SKILL.md` links `./embed/EMBED.md` and `./resources/RESOURCES.md`; no directory named for a former sub-skill exists
- [x] 2.2 Change the conformance suite to enumerate top-level `SKILL.md` files only and to fail on a nested one (the `agent-skills-conformance` delta)

### Green

- [x] 2.3 `git mv` each sub-skill directory to its branch directory and its `SKILL.md` to the branch document (`embed/EMBED.md`, `resources/RESOURCES.md`), and commit the renames alone
- [x] 2.4 Remove the frontmatter from the four branch documents; check every trigger phrase their descriptions carried is claimed by the parent's description, and report any that is not rather than adding it

### Refactor

- [x] 2.5 Review implementation and refactor as needed

## 3. Prose and security
<!-- depends_on: 2 -->

### Red

- [x] 3.1 Write failing tests: `formio-angular/SKILL.md` and `formio-react/SKILL.md` each carry a `## Security` section that states the render-only-what-you-control rule and links `../formio-form/SKILL.md`; neither `embed/EMBED.md` has a `## Security` section; the security-section convention list names the two parents in place of the former sub-skills; the shared-prose suite no longer allows the framework copies and reports no parent paragraph as (nearly) identical to `formio-form`'s

### Green

- [x] 3.2 Write each parent's `## Security` section to its own surface (core rule, what the framework's mounting adds, the direction to `formio-form`'s section), and delete the copied section from both `embed/EMBED.md` files; check that every rule the deleted copy stated is either framework-specific and now in the parent, or in `formio-form`'s section
- [x] 3.3 Rewrite the parents' dispatch tables, handoff steps and branch prose to name `embed/EMBED.md` and `resources/RESOURCES.md`; delete the "nested sub-skill loaded by path, not separately registered" statements
- [x] 3.4 Update every other skill document that names a former sub-skill or its path (`formio-application/FRAMEWORK.md`, `SKILL.md`, `INTENT.md`; `formio-angular/AUTH.md`, `BOOTSTRAP.md`; `formio-react/EXISTING.md`, `CONFIG.md`, `BOOTSTRAP.md`; `formio-resource-planner`; the branches' own references) to name the branch

### Refactor

- [x] 3.5 Review implementation and refactor as needed

## 4. Tests and harnesses
<!-- depends_on: 3 -->

### Red

- [x] 4.1 Run `pnpm --filter @formio/skill-tests test` and `pnpm --filter @formio/mcp test`; record every suite that fails on a former sub-skill path or name

### Green

- [x] 4.2 Point each failing suite at the branch documents; a suite that asserted a sub-skill's frontmatter or description asserts the branch document's absence of frontmatter instead, or is removed with its requirement
- [x] 4.3 Update the `formio-angular-resources` and `formio-react-resources` eval harnesses (`README.md`, `evals.json`, `grade.py`) to load `resources/RESOURCES.md`; keep their directory names

### Refactor

- [x] 4.4 Review implementation and refactor as needed

## 5. Unchanged routing and content
<!-- depends_on: 4 -->

### Red

- [x] 5.1 Re-take the three routing snapshots and confirm each is byte-identical to its 1.1 counterpart; if one differs, stop and run the full routing eval per its README

### Green

- [x] 5.2 Diff each branch document against its 1.2 body and each `references/` listing against its 1.2 sha256 listing; every difference is a path or name rewrite from group 3
- [x] 5.3 `pnpm test`, `pnpm lint`, `pnpm format:check`, `pnpm check:releases`, `pnpm sync:versions --check`, `pnpm test:plugin` and `openspec validate nested-sub-skill-layout --strict` pass
- [x] 5.4 Add a minor changeset for `@formio/ai` stating that the four sub-skills are now branch documents of `formio-angular` and `formio-react`, and that Codex no longer lists them as separate skills
- [x] 5.5 `npx skills add <checkout> --list` offers the same thirteen skills as before

### Refactor

- [x] 5.6 Review implementation and refactor as needed

## 6. Documentation and specs
<!-- depends_on: 5 -->

### Red

- [x] 6.1 List every markdown file outside `openspec/changes/archive/` and the skills trees that names a former sub-skill or its path (the 1.3 list, restricted to `*.md`)

### Green

- [x] 6.2 Rewrite them: `CLAUDE.md` (Skills Library and Iterating on skills paragraphs, and the Security-section paragraph, which today says the framework embed skills carry an identical copy of `formio-form`'s), `README.md`, `PROCESS.md`, `plugins/formio-ai/README.md`, `packages/skill-tests/README.md`, and incidental mentions in `openspec/specs/*/spec.md` outside the requirements this change modifies. Do not run Prettier on these files
- [x] 6.3 `git grep` the tracked tree for the four former names and paths; every remaining hit is a deliberate mention (eval harness names, changelogs, archived changes)

### Refactor

- [x] 6.4 Review implementation and refactor as needed
