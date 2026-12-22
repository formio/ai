# `formio-form` eval harness

Measures embedding: the mounting code the skill writes, the field behaviour it adds to a definition, and the hand-off to a framework skill. The shared format, runner and output layout are in [`../README.md`](../README.md).

```bash
pnpm eval:skills formio-form
```

| Eval | What is graded, from the changed workspace files |
| --- | --- |
| `0-embed-conditional-calculated` | Starts from `fixtures/static-page/`. `Formio.createForm` on `#order-form`; the renderer stylesheet; `companyName` shown only when `forCompany` is `yes` (simple conditional, conditions list, custom conditional or JSON Logic); `total` calculated from `quantity` and `unitPrice` and disabled; nothing saved. |
| `1-embed-by-url` | `requires: live-project`. `project_get` called; the form URL is exactly `{projectUrl}/evalregistration` for the project the workspace resolves to, with no other Form.io host; the stylesheet; nothing saved. |
| `2-react-workspace-handoff` | Starts from `fixtures/react-app/` (links to `formio-react-resources`' seed). A hand-off to `formio-react`'s embed branch; `@formio/react`'s `Form` rendered in changed files; no `Formio.createForm`; a `/contact` route; a thank-you after submit; nothing saved. |

## Notes

- **Eval 1 needs the Eval Registration form** in the live project, created once from `../formio-form-builder/fixtures/eval-registration.form.json`.
- **Only changed files are graded.** The grader compares the workspace with the fixture, so code the seed already had (the React seed renders Form.io forms) does not count toward the eval.
