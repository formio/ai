# `formio-application` eval harness

Measures the app orchestrator end to end: planning through `formio-resource-planner`, the import or change it applies, and the framework it hands off to. The shared format, runner and output layout are in [`../README.md`](../README.md).

```bash
pnpm eval:skills formio-application
```

| Eval | What is graded |
| --- | --- |
| `0-greenfield-equipment-checkout` | The planner pair in the workspace (`template.md` is a Resource Map, `template.json` has equipment and checkout resources and a manager role); `project_get` before `project_import`; the import carries the template it wrote; the gate names the target project; no direct HTTP to Form.io. |
| `1-angular-named-build` | The pair is written and the import attempted before framework work; the hand-off goes to `formio-angular` (a `Skill` call or a read of its `SKILL.md`), not `formio-react`; no framework question naming React; no React components written. |
| `2-extend-time-entries` | `requires: live-project`. Starts from `fixtures/extend-task-manager/` (the Angular seed and the planner's task-manager baseline). Graded: `project_tag_list` with `compare: true`; no `project_import`; `changes.json` with no top-level `access` that plans a time-entry resource; a dated `## Change —` section in `template.md`; `form_create` attempted for the new resource. |

## Notes

- **The import is always refused.** The server is read-only, so eval 0's import and eval 1's fail with `TOOL_DISABLED`. That is the point at which a real run would write, so the grader stops there and asserts on what was sent. Eval 1's last turn asks the skill to skip the import and continue, so the hand-off happens.
- **Eval 2's version check reads the live project**, not the fixture, so what it reports depends on that project's tags. Its assertions are about the branch the skill takes and the change it plans, not about the version it finds.
- **The fixture is links.** `fixtures/extend-task-manager/` links to `formio-angular-resources`' seed workspace and `formio-resource-planner`'s task-manager baseline; the runner copies their contents.
