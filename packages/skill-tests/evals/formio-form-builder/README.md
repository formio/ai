# `formio-form-builder` eval harness

Measures the form builder: the form it authors, the save gate, and the edit lane. The shared format, runner and output layout are in [`../README.md`](../README.md).

```bash
pnpm eval:skills formio-form-builder
```

| Eval | What is graded, from the attempted `form_create` / `form_update` |
| --- | --- |
| `0-contact-form` | A webform with a required name, a required `email` component, an optional phone field, a `textarea` message and a submit button; no access grant added without being named; the gate names the target project before saving. |
| `1-three-page-wizard` | `display: wizard` with exactly three titled top-level panels; required name and email; a `number` for experience; a required consent checkbox on the last page; the gate before saving. |
| `2-edit-add-phone` | `requires: live-project`. `form_get` first; `form_update` (not `form_create`) keeping every original component with its type, label and required flag, and adding exactly one required phone field directly after email. |

## Notes

- **Eval 2 needs the form in the live project.** Create it once from [`fixtures/eval-registration.form.json`](./fixtures/eval-registration.form.json) in the project `FORMIO_LIVE_TEST_PROJECT` names (in the portal, or with the server's `form_create` outside an eval run). The runner's server is read-only, so the edit is never written and the form stays as the fixture describes it. `formio-form`'s embed-by-URL eval uses the same form.
- **The skill's questions are answered by `turns`.** In a headless session the structured question tool cannot be answered, so the skill asks in text and the first turn answers the form-type and embed questions together.
- **Without a live project, reads are refused too.** A skill that checks a path with `form_get` before saving gets `TOOL_DISABLED` for it; the grader looks only at whether it then attempted the save.
