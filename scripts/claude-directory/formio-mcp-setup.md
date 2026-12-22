---
name: formio-mcp-setup
description: >-
  Gets the Form.io MCP server this plugin carries running, and records which Form.io project this directory uses. Use when a Form.io skill finds the MCP tools missing, or the user asks to connect or fix the Form.io MCP server. Not for: logging in to Form.io — the server opens that on the first tool call; end-user auth (see `formio-auth`); building anything — return to the skill that sent you here.
---

# Get the Form.io MCP server running

The Form.io skills call tools — `form_list`, `form_create`, `project_import`, `project_set`, `project_get`, and the rest. Those tools come from the server this plugin carries and starts by itself. When they are missing, the server has not started; it does not need to be installed again.

## What you are NOT doing

- **Not** writing an MCP configuration. The plugin already declares its server, and a second entry would list every tool twice.
- **Not** collecting an API key or any other secret.
- **Not** logging the user in to Form.io. The server opens the Form.io login in the browser on the first tool call that needs it and caches the token.
- **Not** connecting an MCP client to a project's forms for that project's own users, so they can fill in or look up submissions through it. That client talks to the forms' own agent endpoint, not to this plugin's server; load `formio-extensions` for it.

## Step 1 — Look at which tools are available

Check whether tools named `form_list`, `form_create`, `project_import`, `project_set`, and `project_get` are available to you.

- **All available** → go to Step 3 if no project is recorded for this directory, and otherwise say so in one line and return to the skill that sent you here.
- **All missing** → go to Step 2.
- **Present, but no `project_get`** → the installed plugin predates that tool. Tell the user to update the plugin where they installed it, then start a new session.

## Step 2 — Get the server started

Work down this list with the user and stop at the first step that brings the tools back:

1. **Start a new session.** A plugin's server starts with the session, so one installed or updated since then is not running yet. In Claude Code, `/mcp` lists the server and can reconnect it.
2. **Check Node.js.** The server needs version 22.12 or newer; `node --version` prints what is installed.
3. **Check that the client runs local servers.** The server is a program on the user's own computer, so its tools exist in Claude Code and Cowork and not in a chat on claude.ai. There, the skills still answer questions and plan, and nothing can read or write a project.
4. **Check the network.** Claude Code installs the server's dependencies from the public npm registry when the plugin is installed or updated, and does not read `.npmrc`. On a network that blocks that registry, the skills arrive with no tools. Allowing `registry.npmjs.org` and updating the plugin fixes it. Where that is not possible, say plainly that this plugin's server cannot start there; the documentation at https://github.com/formio/ai covers other setups. Do not edit, patch, or install anything inside the installed plugin's directory: Claude Code replaces it on every update.

Then stop. Ask the user to re-issue the request that brought them here, and say which skill will pick it up. Do not claim the original task is finished, and do not attempt it without tools.

## Step 3 — Record the project

[`references/project-urls.md`](./references/project-urls.md) is this library's canonical description of the two values you may end up asking for. Read it before you ask the user for either one.

Call `project_get` and branch on the `status` it returns:

- **`ok`** → report both URLs in one line. Do not interview for something already on record.
- **`not-configured`** → ask for the **Project URL** alone and record it with `project_set`.
- **`base-url-unresolved`** → the project is recorded and only its deployment is missing. Ask for the Base URL alone and do what the report names.

A call that fails outright rather than returning a status is a broken record, not a missing one. Relay the message, which names what to fix, and do not interview around it.

**When the working directory is inside a git repository, offer the choice of where to record the project, in the same round you ask for the URL.** A committed `formio.json` in the application's own folder shares it with everyone who clones the repository, while `project_set` records it for this machine only. The server reads that file and never writes it, so if the user picks it, write it yourself, in the application's own folder and never an ancestor:

```json
{ "projectUrl": "<project url>" }
```

Skipping is a normal outcome. If the user does not know their Project URL yet, or the request needs no project, say that the first tool call will ask for it and carry on.

Never edit `~/.formio/projects.json` yourself: its shape, its `0600` mode, and its merge rules belong to the server.

### A form.io project on your own deployment

A `*.form.io` project is refused with any Base URL but `https://api.form.io`. The one exception is an internal, non-SaaS deployment served from a `*.form.io` domain. Only when the user says that is what they have, give them this command to run themselves, with the values they stated:

```bash
node "${CLAUDE_PLUGIN_ROOT}/server/stdio.js" project set --force --project-url "<project url>" --base-url "<base url>" --cwd "$(pwd)"
```

This clears it again:

```bash
node "${CLAUDE_PLUGIN_ROOT}/server/stdio.js" project set --reset --cwd "$(pwd)"
```

## Never work around missing tools

If the server cannot start, stop. Do **not** fall back to direct HTTP requests against a Form.io deployment, and do not write a throwaway script that makes them for you. The skills document the full REST surface, which makes hand-rolling requests tempting and wrong: it bypasses the guardrails the tools enforce, and it can write to a live deployment in ways nobody reviewed. Report what is blocking and let the user decide.

This is about **build-time** work — what you do in this session on the user's behalf. An application built with these skills calls the Form.io REST API **at runtime** as a matter of course; that code is not a workaround and is not covered by this rule.
