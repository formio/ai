## MODIFIED Requirements

### Requirement: Sub-skill layout and reference set

The React resources branch SHALL live at `plugins/formio-ai/skills/formio-react/resources/` with `RESOURCES.md` (no frontmatter) plus a `references/` directory containing at least:

- `interview-guide.md` — how to read the planner's `template.md` / `template.json` pair, the guard decisions, and the interview rounds
- `phase-a-plan-template.md` — the Scaffolding Plan template, the pattern-to-file mapping, and the `frontend-design` rule
- `kernel-contract.md` — the generated kernel's module surface and semantics, satisfying the `formio-resource-kernel` capability's extractable-contract requirement
- `resource-patterns.md` — the concrete code for every generated pattern: the pure domain functions, the loader and action factories, and route assembly
- `hierarchy.md` — how to build a nested resource application: param naming, ancestor bindings, composing route arrays at depth, the filtered child list, the pre-filled child create screen, breadcrumbs, and the current-user binding
- `app-integration.md` — `createBrowserRouter` assembly, the root loader, `requireUser` wiring, the generated list table and its search-param pagination, error boundaries, and the design-system hooks
- `worked-example.md` — one end-to-end walk-through from planner input to representative generated files

Reference documents carry no frontmatter and are loaded by path.

#### Scenario: Reference set is present and non-empty

- **WHEN** the repository is inspected after the change is applied
- **THEN** `formio-react/resources/RESOURCES.md` exists without frontmatter
- **AND** each named reference file exists under `formio-react/resources/references/` and is non-empty

## REMOVED Requirements

### Requirement: Sub-skill trigger surface

**Reason**: `formio-react-resources` is no longer a skill; `resources/RESOURCES.md` has no frontmatter and so no description.

**Migration**: React-named resource requests reach `formio-react`, whose description claims "add Form.io CRUD to my React app", and both CRUD branches load `resources/RESOURCES.md`; framework-agnostic extension phrasing stays with `formio-application`.
