---
name: formio-extensions
description: >-
  Catalog of Form.io extensions, capabilities installed apart from this library: hands a request to the installed extension's skill, or tells the user how to install it. Use when the user asks for: Universal Agent Gateway (UAG): AI agents to fill in, triage, score or decide every submission, agent-ready forms, chats, prefill, uploads, MCP clients. Not for: a form (see `formio-form-builder`), app (see `formio-application`), embed (see `formio-form`) or action (see `formio-actions`) needing no extension; this library's MCP server (see `formio-mcp-setup`).
---

# Form.io extensions

Some Form.io capabilities have a skill of their own that is installed separately from this library, as an **extension**, so that a project that never uses one does not carry it. This skill is how a request for one of them reaches it. It holds no knowledge of any extension's subject: it finds the row the request belongs to, hands the request to that extension's skill when it is installed, and tells the user how to install it when it is not.

## The registry

One row per published extension. The Skill column is the extension skill's name; an install column says how to add it in that client.

| Extension | Skill | Covers | Skills CLI install | Claude Code install | Cursor install | Codex install | GitHub Copilot install |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Universal Agent Gateway (UAG) | `formio-uag` | Agentic forms with the Form.io UAG 2.0: agents that fill in, triage, score or decide forms; a chat on a form; forms that fill themselves in from a description; the AI Document component; MCP clients on forms; "Agent: Run task" workflows; deploying the UAG and its engines | `npx skills add formio/uag` | `/plugin install formio-ai-uag@formio`, from the `formio` marketplace (`/plugin marketplace add https://github.com/formio/ai.git`); installs the core plugin with it | Link the `formio-ai-uag` plugin folder into `~/.cursor/plugins/local/` from the `formio/ai` clone inside that same folder, since Cursor ignores a link that points outside it, then restart Cursor; the commands are at https://github.com/formio/ai#cursor | `codex plugin add formio-ai-uag@formio`, from the `formio` marketplace (`codex plugin marketplace add formio/ai`), or `/plugins` in the Codex CLI; the Codex IDE extension loads no plugins, so give it the Skills CLI route | `copilot plugin install formio-ai-uag@formio`, from the `formio` marketplace (`copilot plugin marketplace add formio/ai`); in VS Code, install `formio-ai-uag` from the same marketplace under **Browse** in the Agent Customizations editor |

## Match the request to a row

Read the request against the Covers column and pick the one row it belongs to. A request can also carry work this library owns — a new form, an application, an action that is not an agent's — and that part stays with the core skill that owns it; only the part the row covers goes through the steps below.

## When the extension is installed

Check whether the row's skill is in your list of available skills, under its bare name or a client-namespaced one (for example `formio-ai-uag:formio-uag` for `formio-uag`). If it is, load that skill and follow it for the part of the request the row covers. Nothing further here applies.

## When the extension is not installed

1. Tell the user which extension covers the request and why it is a separate install: it is published apart from this library so projects that do not use it do not carry it.
2. Offer the extension by the same route this library was installed by. If its skills are loaded from a `.agents/skills/` directory, or the user installed them with `npx skills add`, give the Skills CLI route. If they came in as a plugin — the client lists them under a namespaced name such as `formio-ai:formio-extensions`, or the user says so — give the row's install route for the client you are running in. For a client the table has no column for, or when you cannot tell, give the Skills CLI route, and offer it too if the plugin route fails: it works in every skills-capable client.
3. Say that their client may need a reload or a new session before the new skill is listed, and that you will continue once it is.
4. Wait for them. Do not run the install yourself: installing software is the user's decision, and some clients need a reload you cannot perform.

While you wait, do not attempt the extension's subject from memory or general knowledge — no configuration, properties, deployment files or application code for that product. The extension exists because those details are easy to get wrong without it, and a plausible guess written into a form or a deployment is worse than a pause. Any part of the request a core skill owns may go ahead now, through that skill.

## If the user declines

Say plainly what you cannot do without the extension — the part of the request its row covers — and offer the parts a core skill owns. Do not substitute a general-knowledge version of the extension's work.
