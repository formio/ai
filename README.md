# The Form.io Agentic Coding Plugin <!-- omit from toc -->

[![CI](https://github.com/formio/ai/actions/workflows/ci.yml/badge.svg)](https://github.com/formio/ai/actions/workflows/ci.yml)
[![npm: @formio/ai](https://img.shields.io/npm/v/%40formio%2Fai?label=%40formio%2Fai)](https://www.npmjs.com/package/@formio/ai)
[![npm: @formio/mcp](https://img.shields.io/npm/v/%40formio%2Fmcp?label=%40formio%2Fmcp)](https://www.npmjs.com/package/@formio/mcp)
[![MCP Registry](https://img.shields.io/badge/MCP%20Registry-io.form%2Fformio--mcp-blue)](https://registry.modelcontextprotocol.io/v0/servers?search=io.form/formio-mcp)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

`@formio/ai` is what brings Form.io into your agentic coding environment. It provides a series of tools that enable any developer to perform a number of complex actions against the Form.io Enterprise Server using their favorite Agentic Coding toolsets. This turns the Form.io Enterprise Server into a **Composable Backend for Agentically Coded Applications**.

- [Getting Started](#getting-started)
- [What you get](#what-you-get)
- [Why this exists](#why-this-exists)
- [Agentic Skill Library](#agentic-skill-library)
  - [How it all works together](#how-it-all-works-together)
  - [Orchestration skills](#orchestration-skills)
  - [All skills](#all-skills)
- [Examples and Use Cases](#examples-and-use-cases)
  - [Build complete applications](#build-complete-applications)
  - [Build forms and wizards](#build-forms-and-wizards)
  - [Embed forms in existing applications](#embed-forms-in-existing-applications)
  - [Make forms agent-ready](#make-forms-agent-ready)
  - [Work the REST API via prompt](#work-the-rest-api-via-prompt)
- [Using the MCP server without the skills](#using-the-mcp-server-without-the-skills)
  - [Manual configuration](#manual-configuration)
- [MCP server tools](#mcp-server-tools)
  - [Forms](#forms)
  - [Roles](#roles)
  - [Actions](#actions)
  - [Project](#project)
  - [Diagnostic](#diagnostic)
- [Authentication](#authentication)
  - [Login-form auto-resolution](#login-form-auto-resolution)
- [Environment variables](#environment-variables)
- [Contributing](#contributing)
- [License](#license)

## Getting Started

You need a coding agent, [Node.js 22.12 or newer](https://nodejs.org) for the MCP server, and a Form.io project. Then choose **one** of the two options below. If your agent has its own section under [Option 2](#option-2-agent-plugin-installation), use that; otherwise use Option 1.

### Option 1: Skills.sh Installation

Run this in a terminal, in your application folder:

```bash
npx skills add formio/ai
```

The command installs the skill library into the `.agents/skills/` folder within your application, which most skills-capable agents read, and links it into `.claude/skills/` when you choose Claude Code. It installs **skills only**. The Form.io MCP server, which is what gives the agent tools like `form_create`, `form_list`, and `project_import`, is connected separately:

- **Claude Code, Cursor, VS Code or Codex:** ask for what you want to build. On first use the bundled `formio-mcp-setup` skill writes the MCP configuration for your client, asks you to approve it, and tells you to reload.
- **Any other agent** (Antigravity, OpenCode, Cline, Devin Desktop, Zed…): add the server yourself, once, from the table in [Manual configuration](#manual-configuration), then reload.

### Option 2: Agent Plugin Installation

If your agent has a section below, installing the plugin is an **alternative** to the command above. A plugin install already includes the skills *and* the MCP server. Each extension is a plugin of its own, installed beside `formio-ai` the same way; it uses `formio-ai`'s MCP server rather than starting one of its own.

The Claude Code install is verified end to end. The Codex CLI and GitHub Copilot CLI commands are verified to install both plugins and register the MCP server. The Cursor, VS Code and Kiro steps follow each client's own documentation and have not been tried by hand yet. For the clients that install from a marketplace, `pnpm check:clients` confirms that the marketplace index resolves to the skills and MCP server the client would load. If an install fails for you, please [open an issue](https://github.com/formio/ai/issues) naming the client and its version.

| Client | `formio-ai` | `formio-ai-uag` |
| --- | --- | --- |
| Claude Code | Skills and MCP server | Skills |
| Cursor | Skills and MCP server | Skills |
| Codex | Skills and MCP server | Skills |
| GitHub Copilot CLI | Skills and MCP server | Skills |
| VS Code | Skills and MCP server | Skills |
| Kiro IDE | Skills and MCP server | Skills |
| Codex IDE extension | Skills only, with `npx skills add formio/ai` | Skills only, with `npx skills add formio/uag` |
| Any other skills-capable agent | Skills only, with `npx skills add formio/ai` | Skills only, with `npx skills add formio/uag` |

#### Claude Code

Run these inside Claude Code, one at a time:

```
/plugin marketplace add https://github.com/formio/ai.git
/plugin install formio-ai@formio
```

Add an extension with `/plugin install formio-ai-uag@formio`. Start a new session after installing.

If the first command answers `Cannot add marketplace "formio": its source doesn't match its extraKnownMarketplaces entry`, you already added this marketplace, written as `formio/ai` instead of the full URL. Nothing is wrong: run `/plugin marketplace update formio` to refresh it, then the install command.

#### Cursor

Cursor loads plugins from its local plugins folder. In a terminal, clone this repository into that folder and link the plugin beside it, then restart Cursor:

```bash
mkdir -p ~/.cursor/plugins/local
git clone https://github.com/formio/ai.git ~/.cursor/plugins/local/.formio-ai
ln -s .formio-ai/plugins/formio-ai ~/.cursor/plugins/local/formio-ai
```

To add the extension, link it the same way: `ln -s .formio-ai/plugins/formio-ai-uag ~/.cursor/plugins/local/formio-ai-uag`. `git -C ~/.cursor/plugins/local/.formio-ai pull` updates both. Open **Customize** to confirm the skills and the `formio-mcp` server are listed.

- **Keep the clone inside `~/.cursor/plugins/local`.** Cursor ignores a link that points outside that folder. If you followed an earlier version of these steps, which cloned into `~/.cursor/formio-ai`, remove the old link with `rm ~/.cursor/plugins/local/formio-ai` and run the commands above.
- **On Windows**, copy the `plugins/formio-ai` folder into `%USERPROFILE%\.cursor\plugins\local\formio-ai` instead of linking it, and copy it again to update.
- **On a Cursor Enterprise plan**, an admin must turn on **Allow local plugin imports** first. It is off by default.

#### Codex

```bash
codex plugin marketplace add formio/ai
codex plugin add formio-ai@formio
```

Add an extension with `codex plugin add formio-ai-uag@formio`. You can also install both from the **Form.io** marketplace under `/plugins` in the Codex CLI. The skills load in your next session. The Codex IDE extension does not load plugins; there, use `npx skills add formio/ai` from Option 1.

#### GitHub Copilot CLI

```bash
copilot plugin marketplace add formio/ai
copilot plugin install formio-ai@formio
```

Add an extension with `copilot plugin install formio-ai-uag@formio`.

#### VS Code

Turn on agent plugins with the `chat.plugins.enabled` setting, then add this repository as a plugin marketplace in your user `settings.json`:

```json
"chat.plugins.enabled": true,
"chat.plugins.marketplaces": ["formio/ai"]
```

Then install `formio-ai` from **Browse** in the Agent Customizations editor. Or paste this URL into your browser's address bar; it adds the marketplace and installs the plugin in one step after you confirm:

```text
vscode://chat-plugin/install?source=formio%2Fai&plugin=formio-ai
```

Plugins installed with the GitHub Copilot CLI also appear in VS Code.

#### Kiro

Kiro installs the plugin as a power. In the Kiro IDE, open the Powers panel, choose **Add Custom Power**, then **Import power from a repository URL** (**Import power from GitHub** in versions before 1.4.236), and enter the plugin's folder:

```text
https://github.com/formio/ai/tree/main/plugins/formio-ai
```

Add the extension the same way with `https://github.com/formio/ai/tree/main/plugins/formio-ai-uag`. In the Kiro CLI, use Option 1 and add the server from [Manual configuration](#manual-configuration).

### Project Setup <!-- omit from toc -->

Neither install route asks for a URL. The Project URL and Base URL are resolved per working directory, so one install can serve several projects, and the answer travels with the code rather than with your machine. The first Form.io tool call that needs a project reports what is missing and names the command that supplies it:

```bash
# What does this directory resolve to?
npx -y @formio/mcp@1.1.0 project get --cwd "$(pwd)"

# Record it for this machine…
npx -y @formio/mcp@1.1.0 project set --project-url "<project url>" --cwd "$(pwd)"

# …or commit it with the application, tracked in git and shared with everyone who clones it:
# write a formio.json in the application's own folder (the server reads it, never writes it)
echo '{ "projectUrl": "<project url>" }' > formio.json
```

The skills do this for you: each one calls the `project_get` tool before its first call — over the connection the server already has, not through a shell — and asks only for whichever value the server says is missing. Two values can be involved:

- **Project URL** — the endpoint for your project. On our SaaS environment (https://portal.form.io) that is a sub-domain such as `https://myproject.form.io`. Self-hosted, it depends on how your deployment routes projects: a sub-directory (`https://forms.mysite.com/myproject`) or a sub-domain of your own domain (`https://myproject.mysite.com`).
- **Base URL** — the endpoint for the deployment. On our SaaS environment it is **always** `https://api.form.io` — never your project's `*.form.io` sub-domain. Self-hosted, it is the deployment host, often a sub-domain of your own domain, e.g. `https://forms.mysite.com`.

You usually only supply the first. The Base URL is worked out from the Project URL wherever it can be — `https://api.form.io` for a `*.form.io` project, and the parent path for a sub-directory-routed one. The exception is the sub-domain routing case, where the project host and the deployment host differ by design and neither can be derived from the other; there the server asks for the Base URL explicitly rather than guessing.

Those derivations are also enforced: a `*.form.io` project paired with anything but `https://api.form.io` is refused, because for every project on our SaaS environment that pairing is a mistake that surfaces later as unexplained 404s or a portal login sent to a deployment you do not use. One deployment shape is indistinguishable from that mistake — an internal, non-SaaS deployment served from a `*.form.io` domain, which our QA team tests — so `project set` takes a `--force` flag for it:

```bash
npx -y @formio/mcp@1.1.0 project set --force \
  --project-url "https://myproject.form.io" --base-url "https://api.internal.example" --cwd "$(pwd)"
```

`--force` requires **both** URLs in the same call: it records the pair you state, never one half completed from the record or by derivation. Every check is skipped for that pair — including the ones about a Project URL on its own — so what is recorded is exactly what you type. The pair is then honoured on every later read — `project get` reports it as forced rather than refusing it. It is deliberately a shell-only flag: the `project_set` tool does not take it, so no agent decides to waive a check.

The override belongs to the pair, not to the directory. Re-pointing the directory at a different project drops it and the checks apply again, while a write that leaves both halves untouched keeps it — an agent re-recording the project it already resolved must not undo your decision. That also means re-recording the same pair without `--force` changes nothing, so clearing the record is the way back:

```bash
npx -y @formio/mcp@1.1.0 project set --reset --cwd "$(pwd)"
```

`--reset` removes this directory's entry from `~/.formio/projects.json` — nothing else — and prints what the directory resolves to afterwards, which may still be a committed `formio.json` or the environment. It takes no URLs, exits `0` whenever the record was cleared (run `project get` to see whether the directory is serviceable), and is what every forced report names as the way to put the checks back.

To sign out, or to switch accounts, remove the cached login for the directory's deployment:

```bash
npx -y @formio/mcp@1.1.0 project logout --cwd "$(pwd)"
```

`project logout` removes one deployment's token from `~/.formio/mcp-tokens.json` — the deployment the directory resolves to, exactly as `project get` resolves it, or the one `--base-url <url>` names — and leaves every other entry in place. A running server notices on its next call there and opens the login page again, so no restart is needed. It exits `0` whether a token was removed or none was cached, and says which; `2` when the command could not answer, including a token cache it cannot read or write; `1` when nothing is mapped for the directory, as `project get` reports it, or when `--base-url` is not a valid URL; and `3` when a project resolved but its deployment could not be determined. In both of those cases `--base-url` names the deployment directly.

## What you get

- **Agent plugin: `@formio/ai`.** Installs the MCP server and the skill library together in Claude Code, Cursor, Codex, GitHub Copilot CLI, VS Code and Kiro. Each client reads the manifest it understands.
- **MCP server: `@formio/mcp`.** Form.io operations (`form_*`, `role_*`, `action_*`, `project_*`) as MCP tools. Works with any client that can start a local (stdio) MCP server; [Manual configuration](#manual-configuration) lists twelve.
- **Skills library:** Coding agent skills covering app orchestration, form building (webforms and wizards), form embedding, resource planning, JSON-schema authoring, action configuration, authentication & authorization, the `@formio/js` SDK surface, and the full Form.io REST surface.

## Why this exists

Form.io has been the data standardization layer for enterprise data for a decade. With the proliferation of AI coding agents, that standardization matters more, not less.

**Build on the Form.io platform, not from scratch.** The agent builds complete applications including the data models, forms, workflows, and business logic. Form.io is the platform it builds on. The APIs, data patterns, RBAC, audit infrastructure, and form management capabilities are production-grade and already there. The agent uses them as tools to build applications better.

**Standardization across every AI-built app.** One model, one set of rules, one audit trail, regardless of which team or which agent built it. With a standardization layer, multiple teams ship multiple applications, all with defensible, reconcilable data layers across the enterprise.

**Governance built in.** RBAC, group permissions, change history, audit trails — all emitted on the first pass. Every app lands inside the same compliance envelope the enterprise already runs on.

## Agentic Skill Library

The plugin ships an activatable skill library. Your agent loads the relevant skill on demand based on what you ask — you rarely need to name one explicitly.

### How it all works together

For the full picture — the skills architecture, how the orchestration skills dynamically load the other skills as an agent works through your prompt, how each flow reaches the Form.io Enterprise Server through the MCP server, and Mermaid diagrams of every process flow (building an application, extending one, building a form, embedding a form, changing a project, configuring auth) — read [PROCESS.md](./PROCESS.md).

### Orchestration skills

Orchestration skills are special skills that serve as the **entry point** for most prompts. Rather than covering a single capability, they coordinate the other skills (planning, schema authoring, actions, deployment, framework scaffolding) to fulfill a broad, plain-language request end to end. When you describe *what you want* instead of *which tool to use*, an orchestration skill picks it up and drives the whole pipeline.

| Skill | What it does |
| --- | --- |
| `formio-application` | Framework-agnostic "build me an app" orchestrator. Turns plain-language intent into a running application backed by a Form.io project — planning resources, importing the template, and handing off to a framework implementor. Also handles adding new features to an existing app. |
| `formio-form-builder` | "Build me a form" orchestrator. Builds a single form end to end — webform or multi-page wizard — from intent through schema authoring to a saved form in your deployment, with an optional embed handoff. Also handles field edits to an existing form. |

### All skills

| Skill | What it does |
| --- | --- |
| `formio-application` | Orchestration entry point for building or extending an application on the Form.io platform (see above). |
| `formio-form-builder` | Orchestration entry point for building a single form — webform or wizard — end to end (see above). |
| `formio-form` | Embeds and renders Form.io forms in any web application with the `@formio/js` renderer — pre-fill, conditional fields, calculated values, custom validation, and conditional wizard pages. |
| `formio-resource-planner` | Plans the resource structure, field configuration, and access/permission model from high-level requirements, then emits a ready-to-import `template.json`. |
| `formio-schema` | Reference for Form.io JSON schema — the document shapes for projects, forms/resources, and submissions. Used when constructing, editing, or interpreting any Form.io JSON. |
| `formio-actions` | Reference for configuring Form.io actions — the server-side behavior layer for email notifications, authentication, webhooks, role assignment, and form-to-form saves. |
| `formio-auth` | Authentication and authorization specialist — login/registration, RBAC, SSO (OIDC/SAML/LDAP), Token Swap, Custom JWT, passwordless email tokens, and JWT/session mechanics. |
| `formio-api` | Comprehensive Form.io REST API reference — every endpoint across platform admin, project admin, runtime, and PDF scopes. |
| `formio-sdk` | Reference for the `@formio/js` JavaScript SDK and `@formio/js/utils` Utilities — static and instance methods, VanillaJS rendering, plugins, and helpers. |
| `formio-mcp-setup` | Connects the Form.io MCP server to whichever coding agent is running, and captures the project URL, when the skills were installed without it. |
| `formio-angular` | Angular framework implementor. Turns an approved `template.json` plus a target project into a working Angular app using `@formio/angular`. Delegated to by `formio-application`. |
| `formio-react` | React framework implementor. A router over three branches — greenfield build, add CRUD to an existing app, and embed a form — generating a resource kernel over React Router data routers with `@formio/react`. Delegated to by `formio-application`. |
| `formio-extensions` | Catalog of the Form.io extensions installed separately from this library (below). When you ask for something an extension covers, it hands the request to that extension's skill if it is installed, and tells you how to install it if not. |

### Extensions

Some Form.io capabilities ship as an **extension**: a plugin of its own, installed beside this library, so a project that never uses one does not carry its skill. An extension uses this library's MCP server and core skills, so it needs the library installed too; the Claude Code plugin installs it for you. [`plugins/README.md`](./plugins/README.md) explains how extensions work, with diagrams of the plugin's structure and of how skills load on demand.

| Extension | Skill | What it does | Install |
| --- | --- | --- | --- |
| [Universal Agent Gateway (UAG)](./plugins/formio-ai-uag/) | `formio-uag` | Makes forms agent-ready with the Form.io UAG 2.0 — designs tasks and their `uag*` properties, deploys the UAG and its model engines, and wires applications to it: conversation forms over MCP, the chat widget, Agentic Formflow (the Agent API and `@formio/uag-js`), and agentic workflows with the "Agent: Run task" action. | Claude Code: `/plugin install formio-ai-uag@formio`. Other plugin clients: install `formio-ai-uag` from the same marketplace as `formio-ai` ([see above](#option-2-agent-plugin-installation)). Any skills-capable agent: `npx skills add formio/uag`. |

> **Many skills installed?** Claude Code lists every installed skill's description within a budget of 1% of the model's context window (about 8,000 characters on a 200k-token model) and, over it, keeps only the names of the skills you use least, so it is less likely to choose them on its own. This library keeps its descriptions under 7,200 characters combined, which leaves room in that listing for an extension or two, but every other skill and plugin you have installed shares the same budget. If Form.io requests stop reaching the right skill, check the Skills row in `/context`, and raise the budget with the `skillListingBudgetFraction` setting (for example `0.02`) or the `SLASH_COMMAND_TOOL_CHAR_BUDGET` environment variable.

## Examples and Use Cases

Ready-to-paste example prompts live in [`examples/`](./examples/) — each file is one self-contained prompt plus notes on what it should exercise. To try one, [install the plugin](#getting-started) in your agent, open the agent in a new, empty folder, and paste the prompt:

```bash
mkdir form-app
cd form-app
claude          # or codex, copilot, cursor .
```

Each prompt starts with a skill's name written as a Claude Code command, such as `/formio-application`. In a client that calls skills differently, leave that word out: the rest of the prompt is enough for the agent to choose the skill.

### Build complete applications

Create a brand-new 'greenfield' form-based application — or introduce a new form-based feature within an existing one — using the `formio-application` orchestration skill. The agent plans the data model, imports it into your Form.io project, and scaffolds the front end, using the Form.io platform as the composable backend for the full application logic.

- [CRM Application](./examples/apps/crm.md) — clients, deals, and activity logs with owner-scoped access.
- [Help Desk](./examples/apps/help-desk.md) — customer tickets, agent workflows, internal notes, and email notifications.
- [Storyboard](./examples/apps/storyboard.md) — Trello-style board → swimlane → story kanban with drag-and-drop ordering and team-based access.

***New 'greenfield' applications are generated for Angular (`@formio/angular`) and React (`@formio/react`, with Vite and React Router). In any other framework the agent writes the front end itself, on the Vanilla JS `@formio/js` renderer and SDK.***

### Build forms and wizards

Create complex forms and multi-page conditional wizards with the `formio-form-builder` skill. The agent authors the form JSON and automatically creates the form within any stage of your deployment — including forms whose submission data must adhere to well-defined external schemas such as [FHIR](https://hl7.org/fhir).

- [College Application Wizard](./examples/forms/college-application.md) — multi-page wizard with program-driven conditional pages.
- [FHIR-Compliant Patient Form](./examples/forms/fhir-patient.md) — submission data that conforms to the FHIR Patient resource.
- [Customer Feedback Form](./examples/forms/customer-feedback.md) — conditional follow-up fields and a conditional email notification.
- [Student Onboarding Wizard](./examples/forms/student-onboarding-embed.md) — create a wizard and embed it within your application in one pass.

### Embed forms in existing applications

Embed an existing form or wizard within any HTML-based application using the `formio-form` skill.

- [Embed an Existing Form](./examples/embed/render-existing-form.md) — render a saved form with `@formio/js`, pre-fill it, and handle submit events.

### Make forms agent-ready

Put AI agents in front of your forms with the [Form.io Universal Agent Gateway (UAG)](https://github.com/formio/uag) using the `formio-uag` skill, from the [UAG extension](#extensions) ([install it](#extensions)). The agent tags and configures your forms for agents, designs their tasks, deploys the UAG and its model engines, and wires your application to it: conversation forms over MCP, a chat widget, forms that fill themselves in from a description, and agents that work on every submission. Each prompt below builds a feature shown in the [live demos](https://formio.github.io/uag/examples) on the UAG's site. The UAG's own documentation is at [formio.github.io/uag/developers](https://formio.github.io/uag/developers), and its [agentic coding guide](https://formio.github.io/uag/developers/agentic-coding) walks through building with this plugin.

- [A claim wizard that fills itself in](./plugins/formio-ai-uag/examples/claim-formflow.md) — Agent Input decides the wizard's pages and prefills them; the server re-decides before the save. [Live demo](https://formio.github.io/uag/examples/fill-from-description)
- [Two agents that review every application](./plugins/formio-ai-uag/examples/admissions-workflow.md) — chained "Agent: Run task" actions with an agent role and owned fields. [Live demo](https://formio.github.io/uag/examples/run-task)
- [A chat that files service requests](./plugins/formio-ai-uag/examples/service-chat.md) — the chat widget on a public form, on Form.io Open Source with no license. [Live demo](https://formio.github.io/uag/examples/chat-widget)

### Work the REST API via prompt

The `formio-api` skill knows the full REST surface of your Form.io deployment — create any Resource, Form, Submission, or other entity via prompt.

- [Create a Patient Resource](./examples/api/patient-resource.md) — create a new resource through the MCP server's first-party tools.

## Using the MCP server without the skills

The bundled MCP server is also published standalone as [`@formio/mcp`](https://www.npmjs.com/package/@formio/mcp) — you do not need the agent plugin or the skill library to use it. Any client that can start a local (stdio) MCP server can run it directly and call the [tools below](#mcp-server-tools).

It is also listed in the [official MCP Registry](https://registry.modelcontextprotocol.io/v0/servers?search=io.form/formio-mcp) as **`io.form/formio-mcp`**, so clients that browse the registry can discover and install it without any manual configuration.

### Manual configuration

The server needs Node.js 22.12 or newer. The command is the same in every client; the file it goes in and the key it goes under are not, so there is **no universal `.mcp.json`**:

| Client | File, or command | Key |
| --- | --- | --- |
| Claude Code | `.mcp.json` in the project root | `mcpServers` |
| Claude Desktop | The `.mcpb` bundle from the [latest release](https://github.com/formio/ai/releases/latest), or `claude_desktop_config.json` (**Settings → Developer → Edit Config**) | `mcpServers` |
| Cursor | `.cursor/mcp.json`, or `~/.cursor/mcp.json` for every project | `mcpServers` |
| VS Code | `.vscode/mcp.json` | **`servers`** |
| GitHub Copilot CLI | `.mcp.json` or `.github/mcp.json`, or run `copilot mcp add formio-mcp -- npx -y @formio/mcp@1.1.0` | `mcpServers` |
| Codex | `.codex/config.toml` or `~/.codex/config.toml`, or run `codex mcp add formio-mcp -- npx -y @formio/mcp@1.1.0` | TOML `[mcp_servers.formio-mcp]` |
| Kiro | `.kiro/settings/mcp.json`, or `~/.kiro/settings/mcp.json` for every project | `mcpServers` |
| Antigravity | `.agents/mcp_config.json`, or `~/.gemini/config/mcp_config.json` for every project; or run `agy mcp add formio-mcp -- npx -y @formio/mcp@1.1.0` | `mcpServers` |
| OpenCode | `opencode.json` in the project root | **`mcp.servers`** |
| Cline | Editor extension: **MCP Servers → Configure → Configure MCP Servers**. CLI: `cline mcp add formio-mcp --yes -- npx -y @formio/mcp@1.1.0` | `mcpServers` |
| Devin Desktop (formerly Windsurf) | **Open MCP config file** in Cascade's MCP menu, which opens `~/.config/devin/mcp_config.json` on macOS and Linux | `mcpServers` |
| Zed | Settings file (`zed: open settings file`) | **`context_servers`** |

If the file already exists, add the `formio-mcp` entry beside the servers it holds. Reload the client afterwards: MCP servers are read when a session starts.

**`mcpServers`** is the most common shape:

```json
{
  "mcpServers": {
    "formio-mcp": {
      "command": "npx",
      "args": ["-y", "@formio/mcp@1.1.0"]
    }
  }
}
```

**VS Code uses `servers`**, and **Zed uses `context_servers`**. Everything inside the entry is identical:

```json
{
  "servers": {
    "formio-mcp": {
      "command": "npx",
      "args": ["-y", "@formio/mcp@1.1.0"]
    }
  }
}
```

**OpenCode** names a type and takes the command as one list:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "servers": {
      "formio-mcp": {
        "type": "local",
        "command": ["npx", "-y", "@formio/mcp@1.1.0"]
      }
    }
  }
}
```

**Codex takes TOML**, and has no JSON equivalent:

```toml
[mcp_servers.formio-mcp]
command = "npx"
args = ["-y", "@formio/mcp@1.1.0"]
```

Authentication is the same everywhere: the first authenticated tool call opens the browser portal-login flow, or set the `FORMIO_API_KEY` environment variable beside `FORMIO_PROJECT_URL` — the key applies only to that project — to skip the browser entirely — required on any host with no browser, such as a cloud agent, a container, or CI.

Once connected, prompt the tools directly — no skill activation involved:

```
Using the formio-mcp tools, show me every form and role in my Form.io project, then export the full project template and save it to ./backup/template.json.
```

```
Using the formio-mcp form_create tool, create a new form called "Contact Us" with fields for full name (required), email (required), subject, and message, plus a submit button.
```

Ready-to-paste versions of these live in [`examples/mcp/`](./examples/mcp/): [Inspect and Export a Project](./examples/mcp/inspect-and-export.md) and [Create a Form Directly](./examples/mcp/create-form-direct.md).

One caveat: without the skills, the agent authors Form.io JSON (form schemas, action settings, access arrays) from its own general knowledge instead of the conventions the skill library encodes — every operation the tools cover still works, but you give up the guardrails. The server speaks stdio only, so a client that connects only to remote MCP servers by URL cannot use it. To run it in Docker or from a clone of this repo, see the [MCP server README](./packages/mcp/README.md).

## MCP server tools

The bundled `@formio/mcp` server exposes these 25 tools. Skills prefer these over raw HTTP whenever an operation is covered.

### Forms

| Tool | Purpose |
| --- | --- |
| `form_create` | Create a new form. Use the `formio-schema` skill first to build the JSON definition. On a deployment licensed for revisions, `revisions` defaults to `"original"`. |
| `form_get` | Fetch a single form definition by `_id` or path (`formIdOrPath`). `draft: true` fetches its draft instead. |
| `form_list` | List forms, one page at a time, filtered by `type` and by `tags` (forms carrying every tag given). Returns summary fields unless `select` asks for others. |
| `form_update` | Update a form with its edited JSON. Call `form_get` first, edit with `formio-schema`, then update. `draft: true` saves a draft instead of the live form. |
| `form_publish` | Publish a form's draft as its live version (`formId`, `note`). Fails with `NO_DRAFT` when the form has no draft. Needs the revisions licence (Security Module). |
| `form_revert` | Restore a prior revision's components, tags, properties and display onto the live form (`formId`, `version`, `note`). Needs the revisions licence (Security Module). |
| `form_revision_list` | List a form's revision summaries (`_id`, `_vid`, `_vnote`, `_vuser`, `created`, `modified`), newest first. Requires form revisions to be enabled. |
| `form_revision_get` | Fetch a single immutable form revision by `_vid` or revision document `_id`. |

### Roles

| Tool | Purpose |
| --- | --- |
| `role_create` | Create a new project role, passed as `role: { title, description?, default?, admin? }`. |
| `role_list` | List the project's roles, one page at a time. |
| `role_update` | Update a role (`roleId`, `role`). Fields left out keep their stored value. |

### Actions

| Tool | Purpose |
| --- | --- |
| `action_type_list` | List every action type available on the server — the whole catalog, which Form.io does not page. |
| `action_type_get` | Get an action type's settings schema. Fails with `UNKNOWN_ACTION_TYPE` for a type the catalog does not list. |
| `action_create` | Attach a new action to a form. |
| `action_list` | List the actions on a form, one page at a time. |
| `action_get` | Get a single action by ID. |
| `action_update` | Update an action. Fields left out keep their stored value. |
| `action_delete` | Detach an action from a form. |

### Project

| Tool | Purpose |
| --- | --- |
| `project_export` | Export the project's complete template (roles, resources, forms, actions) as a portable JSON document. With `tag`, export the template a version tag stored — how a workspace's `template.json` is refreshed. |
| `project_import` | Import a template JSON for a first build, from a file with `templatePath` (an absolute path the server can read) or inline with `template`. Each form it names is replaced in place with its actions deleted and recreated, and a template `access` replaces the project's; forms, roles and actions it does not name are kept. Change an existing project with the form, role and action tools. |
| `project_tag_list` | The project's current version and its version tags, newest first. With `compare: true`, the roles, resources, forms and actions changed since the current version. |
| `project_tag_create` | Version the project: Form.io snapshots its current state under a semver `tag` with a `description`. |
| `project_get` | Report which project a directory resolves to, which deployment hosts it, and which layer supplied each. The preflight to run before the first call that reads or writes — it answers from inside the server, with the same resolver every other tool uses, so no shell command is needed to ask it. Returns a `status` of `ok`, `not-configured`, or `base-url-unresolved`. |
| `project_set` | Persist a Project URL for a directory, in `~/.formio/projects.json`. To record the target with the code instead, write a committed `formio.json` in the application's own folder — the server reads that file and never writes it. One server can serve several workspaces. Registered in every client. A mapping applies to its directory and every subdirectory beneath it, up to the first folder holding `.git` — the same boundary as the `formio.json` search, so a mapping on a parent folder does not reach into a repository cloned beneath it; when several mapped folders contain the working directory, the nearest mapped folder wins. A mapping written here overrides `FORMIO_PROJECT_URL` in the server environment, which is the weakest source. |

### Diagnostic

| Tool | Purpose |
| --- | --- |
| `server_status` | Report the server's name and version and how `cwd` resolves to a project, as `project_get` does. It makes no Form.io request and needs no credentials, so it separates a transport problem from an authentication or configuration one — call it first when other tools fail. |

### Conventions every tool follows

- **`cwd`.** Every tool that resolves a project takes an optional `cwd` and resolves for one directory on each call, chosen in this order: the `cwd` argument; the client's workspace roots, when the client declares the MCP `roots` capability — one root as is, and with several the roots holding a project record (a committed `formio.json` or a directory mapping, a broken one included) decide — the first of them when they all hold the same record, the next source when none holds one, and a refusal with `INVALID_ARGUMENT` listing them when they hold different records; the `CLAUDE_PROJECT_DIR` environment variable, when it is an absolute path; and last the server process's own working directory, which is fixed where the client spawned it. Roots are read once per session and again after `notifications/roots/list_changed`; a `roots/list` that fails or does not answer within 2 seconds leaves the last good list in use, and counts as no roots only when no read has succeeded. `project_get` and `server_status` report the source as `cwdSource` (`argument`, `client-root`, `claude-project-dir` or `server`). Pass `cwd`, as an absolute path, when `cwdSource` is `server` or `claude-project-dir` — both guesses at where the user is — or to target another directory — such as one application in a monorepo that keeps a `formio.json` per app.
- **`formId` and `formIdOrPath`.** `formId` is always a form's 24-character ObjectId `_id`. `formIdOrPath` takes the `_id` or the form's path, and only the reads Form.io serves by path take it: `form_get`, `form_revision_list` and `form_revision_get`. A path passed as `formId` is refused with `INVALID_ARGUMENT`; read the form's `_id` with `form_get`.
- **Lists.** `form_list`, `role_list`, `action_list` and `form_revision_list` take `limit` (default 100), `skip`, `sort` and `select`. Each returns its items under its own key (`forms`, `roles`, `actions`, `revisions`) beside `total`, the number of items the whole query matches, and `hasMore`, which is true while another page exists: call again with a larger `skip` until it is false. When Form.io does not report a total, `total` is absent and `hasMore` is true whenever the page came back full. `action_type_list` returns its `actionTypes` the same way, always with `hasMore: false`.
- **Updates overwrite what they send.** `form_update`, `role_update` and `action_update` send a PUT, which Form.io applies to the stored document: each field in the body overwrites the stored one, and a top-level field left out keeps its stored value. An array or object in the body is stored as given — it replaces the stored one whole rather than merging into it — so send every component, access entry or setting the field should keep.
- **Revision history.** A `form_create` or `form_update` that would save without revision history — the deployment is not licensed for revisions, the body sets `revisions: ""`, or an update targets a form whose revisions are off — is refused with `HISTORY_NOT_ACCEPTED` and writes nothing, unless the call passes `acceptNoHistory: true`. The server never prompts the user itself: the agent relays the refusal, and retries with the user's answer. Drafts, `form_publish` and `form_revert` need the revisions licence and are refused with `LICENSE_REQUIRED` without it.
- **Errors.** A failed call returns `isError: true`, with text that starts with the error's code in brackets — `[NOT_FOUND] …` — followed by the message, and `_meta["io.form/error"]: { code, status?, body? }`, where `status` is Form.io's HTTP status and `body` its response body, truncated to 2,000 characters. An error result carries no `structuredContent`. The codes are `NOT_CONFIGURED`, `BASE_URL_UNRESOLVED`, `CONFIG_UNREADABLE`, `INVALID_ARGUMENT`, `AUTH_REQUIRED`, `FORBIDDEN`, `NOT_FOUND`, `VALIDATION_FAILED`, `LICENSE_REQUIRED`, `HISTORY_NOT_ACCEPTED`, `NO_DRAFT`, `UNKNOWN_ACTION_TYPE`, `REDIRECTED`, `TOOL_DISABLED`, `UPSTREAM_ERROR`, `NETWORK_ERROR` and `INTERNAL`. An argument that fails the tool's input schema is reported by the MCP SDK as plain text, without a code.

---

## Authentication

The MCP server supports two authentication modes:

- **JWT mode (default).** A short-lived local Express server renders the Form.io portal login form; the user signs in once, the JWT comes back via a `/callback` endpoint, and `formioFetch` attaches `x-jwt-token` on every subsequent request. The flow is implicit — the **first authenticated tool call** triggers it on a cache miss. No explicit `authenticate` tool exists.
- **API-key mode.** Set the `FORMIO_API_KEY` environment variable beside `FORMIO_PROJECT_URL`. Requests to the project `FORMIO_PROJECT_URL` names attach `x-token` and skip the browser flow entirely; any other project a committed `formio.json` or a directory mapping resolves authenticates through the portal login instead, and `project_get` says why.

### Login-form auto-resolution

When `FORMIO_LOGIN_FORM` is unset, the server probes these candidates on the first login attempt and caches the first one that responds (1.5-second timeout per candidate):

1. `{baseUrl}/formio/user/login` (portal-base)
2. `{projectUrl}/admin/login` (project admin)
3. `{projectUrl}/user/login` (project user)

The probe runs lazily — only when the local auth page is actually served.

---

## Environment variables

The server's options are environment variables, documented once in the [MCP server README's options reference](./packages/mcp/README.md#environment-variables): every variable with its type, default and description, the order a project is resolved in, and the two options that restrict which tools an agent can run (`FORMIO_READ_ONLY` and `FORMIO_DISABLED_TOOLS`).

---

## Contributing

This is a pnpm + Turborepo monorepo: the `@formio/mcp` MCP server (`packages/mcp/`), the `@formio/ai` agent plugin (`plugins/formio-ai/`, bundling the server + skill library), and the skill test suite (`packages/skill-tests/`). Setup, conventions, skill-authoring guidelines, and the release flow are in [CONTRIBUTING.md](./CONTRIBUTING.md). How the skills and the MCP server fit together at runtime is in [PROCESS.md](./PROCESS.md). Security reports: [SECURITY.md](./SECURITY.md).

## License

[MIT](./LICENSE)
