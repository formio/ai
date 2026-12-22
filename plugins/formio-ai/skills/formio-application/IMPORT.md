# IMPORT — Call `project_import`

> **Both URLs come from `project_get`, never from you.** The **Project URL** is the project this application reads and writes — the one value anyone supplies. The **Base URL** is the deployment hosting it, normally derived from the Project URL rather than supplied. Take both from `project_get` (called with `cwd` set to the workspace root) when the Form.io MCP tools are callable by you, and otherwise ask the user for them — see [`project-urls.md`](../formio-mcp-setup/references/project-urls.md). Never compose, derive, or hand-type either one yourself. Whatever the framework skill this hands off to calls them in its own configuration, those are the values that go there.

This document is loaded by the parent `formio-application` skill during Step 3. It is **not** a standalone skill — no frontmatter.

## What this covers

- **Step 3:** present an import-confirmation preview, invoke the `project_import` MCP tool, handle the three error branches.

The import is for a first build: it runs on the **build-new** branch, directly after Step 2 (Plan), in the same invocation. The Preflight mapped this working directory to the target project, and every tool resolves that mapping on each call, so the project is already live here — there is nothing to reload. Import pushes the full-project `template.json` into a project with no content of its own.

The **modify-existing** branch never imports. An import updates every form the template names in place — its actions are deleted and recreated from the template — and a template's `access` replaces the project's access lists, so re-importing into a project that has content overwrites whatever changed there. That branch applies a change plan with the form, role, and action tools instead: see [`CHANGE.md`](./CHANGE.md).

## Authentication is implicit

There is no named `authenticate` step. The `project_import` MCP call itself is the first authenticated operation in the flow. If a valid JWT is already cached, the call proceeds silently. If no JWT is cached, the MCP server triggers the browser-based portal-login flow automatically; the user signs in, the JWT is cached, and the import call resumes transparently.

### Before calling `project_import` — warn about the browser

Tell the user in one short paragraph BEFORE calling the tool, so a browser window opening mid-call is not surprising:

> I'm about to import the template into your Form.io project. If you are not already signed in on this machine, a browser window will open and ask you to sign in to `<projectUrl>`. Once you log in, the import continues automatically. If you are already signed in (valid cached session), this happens silently.

### Headless-environment fallback

If the environment cannot open a browser (e.g., SSH session without display forwarding, CI, containerized dev environment), the MCP server's auth flow prints the portal-login URL to the console. Watch for that URL and surface it to the user:

> I cannot open a browser window in this environment. Open this URL in your own browser to sign in, then return here: `<printed login URL>`

Detection hint: `process.env.DISPLAY === ""` on Linux, or failing `open` / `xdg-open` on macOS / Linux. Do not over-engineer — if the browser fails to open, the auth flow's own error will surface the URL; pass it through.

## Step 3 — Import

### The offer-to-import gate

Before any import work, ask whether to import at all.

> I have the plan ready — the planner wrote `template.md` (architectural intent) and `template.json` (the Form.io structure). Do you want me to import `template.json` into your Form.io project now? (You can also skip this step and import later yourself, or build the framework app against a project you have already set up. `template.md` stays on disk regardless — it is the seed document the framework skill reads.)

If the user declines, mark the Import step skipped and advance to Step 4 (Framework routing). Do not call `project_import`.

### The confirmation preview

If the user accepts, print a preview BEFORE calling the tool.

```
About to import `template.json` into:

  Base URL:    <baseUrl>
  Project:     <projectUrl>

Template contents:
  - <N> resources: <first-three names>, ...
  - <M> roles:     <role names>
  - <K> forms:     <first-three form names>, ...

WARNING: import is for a first build. Every form the template names that
already exists in this project is updated in place — its actions are deleted
and recreated from the template — and the template's access replaces the
project's access lists. If this project already has content, cancel and
change it through CHANGE.md instead.

Proceed with the import?
```

Wait for explicit approval. Declining returns to the skip path (Step 4 next, no import).

### Call `project_import`

On approval, invoke the MCP tool with `templatePath` set to the absolute path of the planner's `template.json`, so the file is read from disk rather than written out again. Pass the template itself as `template` only when the tool lists no `templatePath` argument, or when its error says the server cannot read that path (a server in a container, for example). Pass `cwd` set to the directory the Preflight's `project_get` reported (its `cwd` field), so the import resolves the same record that call named. A different directory can resolve a different record: at best the import fails with "No Form.io project is configured", at worst it merges the template into whatever project that other directory is mapped to.

```
mcp__formio-mcp__project_import({ cwd: <the cwd project_get reported>, templatePath: <absolute path of template.json> })
```

The tool returns the server's response text on success. Surface it to the user in one sentence ("Imported X resources, Y roles, Z forms into `<project URL>`.") and advance to the config check.

### Post-import — project public config for `{{ config.<key> }}` tokens

Any `{{ config.<key> }}` token in an email template, subject, or other server-rendered string reads from the **project's public configuration**. If the key is absent from the project config, the token renders empty (e.g. an email's "return to app" link ships blank). The importer does NOT populate this — it has to be set separately.

After a successful import, scan the imported `template.json` for `{{ config.<something> }}` tokens (commonly `{{ config.appUrl }}` in Email actions). For each distinct key found:

1. Ask the user for its value (e.g. "What URL should emails link back to? This is your deployed app's address."). Do not guess. If the user is building a 'localhost' application, then use the correct localhost url and inform the user that this will need to be changed when the application is published to a live environment.
2. Ask the user to add them in the Form.io portal: open the project, go to **Settings → Public Configurations**, add each key with its value, and save. No MCP tool writes this, and you do not send the request yourself. Give them the list of keys and values to enter, say that those emails go out with a blank in place of the token until it is done, and continue without waiting.

If no `{{ config.* }}` tokens are present, skip this step. Then advance to Step 4.

### Error branches

Three failure modes. Handle each explicitly; do not silently retry or swallow errors.

#### 1. Auth failure (401/403)

The cached JWT was invalid or rejected, or the portal-login flow was interrupted. The MCP server will already have attempted a fresh portal-login; if that failed too, the tool call errors out. Offer the user three choices:

1. Re-enter the Base URL / Project URL (maybe they gave the wrong one).
2. Skip import and continue to Step 4 — the framework app can still be scaffolded/extended against any existing project whose resources are already set up out-of-band.
3. Bail out of the whole flow.

#### 2. Project not found (404)

The project URL did not resolve. Tell the user plainly and offer:

1. Re-enter the Project URL (typo case).
2. Skip import and continue to Step 4.
3. Bail out.

**Do NOT** auto-create the project. If the user needs to create one, point them at the portal: "Create the project in the Form.io portal, then re-run this flow with its URL."

#### 3. Import validation failure (400)

The server rejected the template. Surface the server's error message verbatim (it usually identifies the offending resource / form / field). Offer:

1. Re-run the planner to fix the template — the user can describe the issue and the planner can revise.
2. Skip import and continue to Step 4 with the already-emitted `template.json` as a local artifact.
3. Bail out.

## What Step 3 hands to Step 4

On successful import, Step 4 receives:

- No URLs: the receiving skill resolves the project with `project_get` for the workspace path, the same directory this step imported against. The full payload is in [`FRAMEWORK.md`](./FRAMEWORK.md) → "Handoff context reference".
- Path to `template.md` on disk (planner wrote it; still there — architectural-intent seed for the framework skill).
- Path to `template.json` on disk (planner wrote it; still there — structured companion).
- A flag: "import succeeded".

On skipped import (user declined or error branch chose skip), Step 4 receives the same paths but with the flag set to "import skipped". Downstream framework SETUP resolves the configuration with `project_get` either way — it never interviews for it, so a skipped import changes nothing about how the framework skill resolves the project.

On "bail out", the flow stops. Partial state: the planner's `template.md` + `template.json` pair still exists on disk (by design — they are artifacts the user can use later). Nothing has been written to the Form.io project on the server.
