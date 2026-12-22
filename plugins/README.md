# Form.io extensions

An **extension** is a Form.io capability whose agent skills are installed separately from the core Form.io agentic coding library (`@formio/ai`). Each extension is a plugin of its own. It installs beside the core library and builds on the core's MCP server and skills. A project that never uses an extension's capability never carries its skill.

This directory holds the source of every extension. Each one is developed and tested here with the rest of the library, published to npm as `@formio/ai-<name>`, and synced to a public install repository for the Skills CLI.

- [Why extensions exist](#why-extensions-exist)
- [Available extensions](#available-extensions)
- [Installing an extension](#installing-an-extension)
- [How the plugin is structured](#how-the-plugin-is-structured)
- [How skills load on demand](#how-skills-load-on-demand)
- [The contract between an extension and the core library](#the-contract-between-an-extension-and-the-core-library)
- [Inside an extension](#inside-an-extension)
- [How an extension is released](#how-an-extension-is-released)
- [Adding an extension](#adding-an-extension)

## Why extensions exist

A coding agent chooses a skill by reading every installed skill's **description**. Those descriptions stay in context in every session. Claude Code, for example, lists them within about 1% of the context window (about 8,000 characters on a 200k-token model). Over that budget it keeps only the names of the least-used skills, so the agent is less likely to pick them on its own. Every skill the library bundles takes part of that budget away from every other skill the user has installed, whether or not the project ever needs it.

The core library covers what nearly every Form.io project needs: applications, forms, embedding, data modeling, actions, auth, the SDK and the REST API. Some Form.io products are used by fewer projects but need a lot of guidance: the Universal Agent Gateway now, and PDF, eSign+ and the Enterprise Form Builder later. Bundling them all would make the core's listing grow with every product. So each of these products ships as an extension instead:

- **A core install pays almost nothing for an extension it does not have.** The core's catalog skill, `formio-extensions`, carries one short trigger phrase group per extension (200 characters at most) in place of the extension's full description. The UAG skill's description alone is 967 characters.
- **The full skill loads only where it is installed,** and only when a request needs it.
- **A request is never lost.** When a user asks for something an extension covers and the extension is missing, the catalog recognizes the request and tells the user how to install the extension. The agent does not try the work from general knowledge.

## Available extensions

| Extension | Skill | Package | What it covers | Install |
| --- | --- | --- | --- | --- |
| [Universal Agent Gateway (UAG)](./formio-ai-uag/) | `formio-uag` | `@formio/ai-uag` | Agentic forms with the Form.io UAG 2.0: agent-ready forms, tasks and `uag*` properties, the chat widget, Agentic Formflow, "Agent: Run task" workflows, MCP clients on forms, and deploying the UAG and its engines | `npx skills add formio/uag`, `/plugin install formio-ai-uag@formio` in Claude Code, or the `formio-ai-uag` plugin in another client ([how](#installing-an-extension)) |

Planned: PDF, eSign+ and the Enterprise Form Builder.

## Installing an extension

An extension needs the core library, so install the core library first or with it.

| Client | Core library | Extension |
| --- | --- | --- |
| Claude Code | `/plugin marketplace add https://github.com/formio/ai.git`, then `/plugin install formio-ai@formio` | `/plugin install formio-ai-<name>@formio`. The marketplace entry declares the core plugin as a dependency, so it is installed with the extension (Claude Code 2.1.319 or later). |
| Cursor | Clone `formio/ai` into `~/.cursor/plugins/local/.formio-ai` and link its `plugins/formio-ai` beside it ([steps](../README.md#cursor)) | Link `plugins/formio-ai-<name>` from the same clone the same way. |
| Codex CLI | `codex plugin marketplace add formio/ai`, then `codex plugin add formio-ai@formio` | `codex plugin add formio-ai-<name>@formio` |
| GitHub Copilot CLI | `copilot plugin marketplace add formio/ai`, then `copilot plugin install formio-ai@formio` | `copilot plugin install formio-ai-<name>@formio` |
| VS Code | Add `formio/ai` to `chat.plugins.marketplaces`, then install `formio-ai` ([steps](../README.md#vs-code)) | Install `formio-ai-<name>` from the same marketplace. |
| Kiro IDE | Import `plugins/formio-ai` as a power by its GitHub URL ([steps](../README.md#kiro)) | Import `plugins/formio-ai-<name>` the same way. |
| Any skills-capable agent, including the Codex IDE extension | `npx skills add formio/ai` | `npx skills add formio/<name>` |

Your client may need a reload or a new session before a newly installed skill appears in its list. You do not have to remember any of this: ask for what you want, and if an extension is missing, the `formio-extensions` skill gives you the right command for the client you are running in.

## How the plugin is structured

The core plugin, `formio-ai`, bundles the MCP server and thirteen skills. One of those skills is the catalog, `formio-extensions`, which links the core to every extension. Each extension is its own plugin with its own skills and no MCP server. It reaches Form.io through the core's server and calls on core skills, such as `formio-form-builder` to write a form or `formio-mcp-setup` to connect the server.

```mermaid
flowchart TB
    User["Developer prompt<br/><i>“let an agent triage these claims”</i>"]

    subgraph Agent["Coding agent — Claude Code, Cursor, Copilot, Codex, Kiro…"]
        direction LR

        subgraph Core["<b>formio-ai</b> — the core plugin · npm @formio/ai"]
            direction TB
            Cat["<b>Catalog</b><br/>formio-extensions<br/><i>one registry row per extension</i>"]
            Orch["<b>Orchestrators</b><br/>formio-application · formio-form-builder"]
            Impl["<b>Implementors</b><br/>formio-resource-planner · formio-angular<br/>formio-react · formio-form"]
            Ref["<b>References</b><br/>formio-schema · formio-actions · formio-auth<br/>formio-api · formio-sdk"]
            Boot["<b>Bootstrap</b><br/>formio-mcp-setup"]
            MCP["<b>@formio/mcp</b> — the one MCP server<br/>form_* · role_* · action_* · project_*"]
            Orch --> Impl --> Ref
            Ref ~~~ Boot
            Boot -. "connects" .-> MCP
        end

        subgraph Exts["<b>Extensions</b> — one plugin each, beside the core"]
            direction TB
            UAG["<b>formio-ai-uag</b><br/>npm @formio/ai-uag<br/>npx skills add formio/uag<br/>skill: <b>formio-uag</b>"]
            Planned["<i>planned</i><br/>PDF · eSign+<br/>Enterprise Form Builder"]
            UAG ~~~ Planned
        end
    end

    Formio["<b>Form.io Enterprise Server</b>"]
    Gateway["<b>Universal Agent Gateway</b><br/>deployed beside Form.io"]

    User --> Orch
    User --> Cat
    Cat -. "routes to" .-> Exts
    UAG -- "calls core skills by name" --> Orch
    UAG -- "tool calls" --> MCP
    Impl -- "tool calls" --> MCP
    MCP -- "HTTPS" --> Formio
    UAG -. "configures, deploys" .-> Gateway
    Gateway --> Formio

    classDef planned stroke-dasharray: 5 5,color:#777
    class Planned planned
```

Three properties of this layout matter:

- **One MCP server.** Only the core plugin starts `@formio/mcp`. An extension declares no server, so installing one never starts a second copy beside the first.
- **Dependencies point one way.** An extension depends on the core, and the core never depends on an extension. The core names an extension skill in one place only, the catalog's registry. No other core skill knows any extension exists.
- **The catalog is the only fixed cost.** Adding an extension adds one registry row and one trigger group to `formio-extensions`, and changes nothing else in the core.

## How skills load on demand

Nothing here is invoked by hand in the normal case. The agent matches your prompt against the skill listing, loads the one skill that claims it, and then reads deeper material only as the work reaches it. Extensions add one branch to that flow: a request for an extension's capability reaches the extension's skill when it is installed, and the catalog when it is not.

```mermaid
flowchart TD
    P["Your prompt"] --> L["Match it against the <b>skill listing</b><br/><i>always in context: every core description,<br/>plus each installed extension's</i>"]

    L -->|"core request"| CoreSkill["Load the core skill's SKILL.md<br/><i>e.g. formio-form-builder</i>"]
    L -->|"extension request,<br/>extension installed"| ExtSkill["Load the extension skill's SKILL.md<br/><i>e.g. formio-uag</i>"]
    L -->|"extension request,<br/>not installed"| Cat["Load <b>formio-extensions</b><br/>find the request's registry row"]

    Cat --> Listed{"Row's skill<br/>in the listing?"}
    Listed -->|"yes"| ExtSkill
    Listed -->|"no"| Install["Give the install route for this client<br/>and wait — <i>no work from general knowledge</i>"]
    Install -. "user installs, reloads" .-> P

    ExtSkill --> Check{"<b>Core check</b><br/>formio-mcp-setup listed?"}
    Check -->|"no"| CoreMissing["Name the core install, then stop<br/>before any core skill or Form.io tool"]
    Check -->|"yes"| Pre["Preflight → project_get → MCP tools"]

    CoreSkill --> Deep["Reach a step → load only that step's<br/>phase document or reference file"]
    Pre --> Deep
```

Each layer costs context only when the work reaches it:

| Material | In context when | Example |
| --- | --- | --- |
| A skill's description | always, for every installed skill | the three-clause description of `formio-form` |
| The catalog's trigger group for an extension | always, in a core install, whether the extension is installed or not | "the Universal Agent Gateway (UAG) — AI agents that fill in, triage, score or decide forms, …" |
| A skill's body (`SKILL.md`) | the skill claims the request | `formio-uag/SKILL.md` |
| Phase documents and references | the work reaches that step or question | `formio-uag/references/workflows.md` |
| An extension that is not installed | never — only its trigger group in the catalog | — |

Here is the same flow as a conversation, for a user who asks for a UAG capability before installing the extension:

```mermaid
sequenceDiagram
    actor U as You
    participant A as Coding agent
    participant C as formio-extensions
    participant X as formio-uag
    participant M as @formio/mcp

    U->>A: “Add a chat to my service request form”
    A->>C: listing match: the catalog's UAG trigger group
    C->>C: registry row: UAG → formio-uag, not in the listing
    C-->>U: “This needs the UAG extension: npx skills add formio/uag<br/>(or /plugin install formio-ai-uag@formio). Reload, and I'll continue.”
    U->>A: installs, reloads, repeats the request
    A->>X: listing match: formio-uag's own description
    X->>X: core check: formio-mcp-setup is listed
    X->>M: project_get, then form_get
    X->>A: the form change goes to formio-form-builder's edit lane
    A-->>U: the change and the chat wiring, behind an approval gate
```

## The contract between an extension and the core library

Tests in `packages/skill-tests/src/` enforce each of these rules (paths below are relative to that directory). A new extension inherits them without extra setup.

| Rule | Why | Enforced by |
| --- | --- | --- |
| An extension declares no MCP server and no plugin `dependencies` in its manifests. | One server per agent. A `plugin.json` dependency Claude Code cannot resolve lets the install finish and then fails to load the plugin; a marketplace-entry dependency refuses the install with a clear message instead. | `extensions/extension-layout.test.ts`, the extension build |
| Each extension skill carries the canonical `## Requires the Form.io core library` paragraph directly before its preflight. | The Skills CLI and Cursor do not resolve plugin dependencies, so the skill itself checks for the core (by looking for `formio-mcp-setup` in the listing) and names the core install when it is missing. | `extensions/core-check.test.ts`, with the text in `extensions/core-check.ts` |
| An extension names core skills and never links to them. | A relative link resolves in this repository and in a Skills CLI install, but not in a plugin install, where each plugin has its own directory. | `extensions/extension-layout.test.ts` |
| The core names no extension skill outside the catalog, and only the catalog gives an extension's install route. | So adding or removing an extension touches one core skill. | `extensions/core-names-no-extension.test.ts`, `no-install-commands-in-skills.test.ts` |
| The catalog's description holds one trigger group of at most 200 characters per extension, and its registry matches this directory. | The catalog is the cost every core install pays for every extension. | `formio-extensions/catalog.test.ts` |
| Every library-wide rule applies to extensions as well: URL terminology, Security sections, shared prose, cross-references and the MCP tool-reference scan. | An extension is shipped product like any core skill. | the enumerators in `skill-descriptions/helpers.ts`, checked by `extensions-scope.test.ts` |
| The core listing budget and routing surface count core skills only. | An extension's description is not in a core install's listing. | `description-budget.test.ts`, the routing eval's install profiles |

## Inside an extension

```
plugins/formio-ai-uag/
├── package.json            npm @formio/ai-uag — version, files, publishConfig, installRepository
├── .claude-plugin/
│   └── plugin.json         Claude Code manifest — name formio-ai-uag
├── .cursor-plugin/
│   └── plugin.json         Cursor manifest — "skills": "skills"
├── plugin.json             Agent Plugins 1.0.0 manifest (vendor-neutral)
├── skills/
│   └── formio-uag/
│       ├── SKILL.md        description, core check, preflight, the skill itself
│       └── references/     loaded on demand
├── examples/               example prompts, synced to the install repository
├── assets/                 marketplace logo
├── README.md               the extension's own install and usage page
└── CHANGELOG.md            written by Changesets
```

`extension-layout.test.ts` allows only these top-level entries, and each one has a named consumer. Eval harnesses live under `packages/skill-tests/evals/`, never in the extension, because everything in the extension directory ships.

## How an extension is released

Each extension is a workspace package, versioned by Changesets independently of `@formio/ai`. A core-only release publishes and syncs no extension, and an extension release does not republish the core.

```mermaid
flowchart LR
    Src["plugins/formio-ai-uag/<br/>in formio/ai"] --> CS["Changeset for<br/>@formio/ai-uag<br/><i>check:releases requires it</i>"]
    CS --> VP["Version Packages PR<br/>bumps package.json ·<br/><i>sync:versions</i> stamps the<br/>manifests and the marketplace pin"]
    VP --> Pub["Release workflow<br/><i>build:extension uag</i> →<br/>npm @formio/ai-uag"]
    Pub --> MP["<b>formio</b> marketplace<br/>npm source, pinned ·<br/>dependencies: formio-ai<br/><i>/plugin install formio-ai-uag@formio</i>"]
    Pub --> Sync["extension-sync job<br/><i>sync:extension uag</i><br/>EXTENSION_SYNC_TOKEN"]
    Sync --> PR["Pull request on formio/uag<br/>agent-plugin/ ← the published tarball ·<br/>marketplace formio-uag"]
    PR --> Merge["Maintainers merge"]
    Merge --> SK["<i>npx skills add formio/uag</i>"]
```

| Command | What it does |
| --- | --- |
| `pnpm build:extension <name>` | Builds `dist/extensions/<name>/`, the tree npm publishes. Fails on a missing manifest, a manifest version that disagrees with `package.json`, an `mcpServers` key, or a marketplace pin that has drifted. |
| `pnpm sync:versions` | Writes each extension's version into its three manifests and into its pinned entry in `.claude-plugin/marketplace.json`. `--check` only reports. |
| `pnpm check:releases` | Fails a pull request that changes `plugins/formio-ai-<name>/` without a changeset for `@formio/ai-<name>`. |
| `pnpm sync:extension <name>` | Opens or updates the pull request on the install repository. `--checkout=<dir>` applies the files to a local directory instead, with no clone, commit or token. Without `EXTENSION_SYNC_TOKEN` it logs a warning and exits successfully. |

Two install routes serve each extension, and the Skills CLI must never offer an extension from the core repository:

- **The `formio` marketplace** (`formio/ai`) lists the extension with an `npm` source. The Skills CLI skips any plugin whose source is not a string, so `npx skills add formio/ai` stays core-only, while Claude Code installs the published version straight from npm.
- **The install repository** (`formio/uag`) carries the synced `agent-plugin/` directory and a marketplace named `formio-<name>` with a relative source, which serves `npx skills add formio/<name>`. Its entry depends on `formio-ai` from the `formio` marketplace, which it allows by name in `allowCrossMarketplaceDependenciesOn`.

## Adding an extension

1. **Create `plugins/formio-ai-<name>/`** with the layout above. In `package.json`, set the name `@formio/ai-<name>`, version `0.0.0`, the `files` list, `publishConfig.directory` `../../dist/extensions/<name>`, `prepublishOnly` `pnpm -w build:extension <name>`, and `formioExtension.installRepository` set to the public repository the Skills CLI installs from. Name all three manifests `formio-ai-<name>`. Then run `pnpm install`, which picks up the new workspace package.
2. **Write the skill** under `skills/`, with a three-clause description and the core-check paragraph directly before its preflight. If it documents an execution surface, add a `## Security` section written for that surface. Add a dev symlink at `.claude/skills/<skill>` so the skill is live in this repository.
3. **Register it in the catalog.** Add a registry row to `plugins/formio-ai/skills/formio-extensions/SKILL.md`, and add one trigger group of at most 200 characters to its description. Then run the routing eval (`packages/skill-tests/evals/skill-routing/`) before and after the change, in the `core` profile and in the new `core+<name>` profile, which comes from the directory. Add prompts that expect the catalog under `core` and the extension's skill under `core+<name>`.
4. **List it in every marketplace index.** In `.claude-plugin/marketplace.json`, add a `formio-ai-<name>` entry with an `npm` source and `"dependencies": ["formio-ai"]`, then run `pnpm sync:versions` to write its pin. In `.cursor-plugin/marketplace.json` and `.github/plugin/marketplace.json`, add an entry with the path source `./plugins/formio-ai-<name>`. In `.agents/plugins/marketplace.json` (Codex), add one with `{ "source": "local", "path": "./plugins/formio-ai-<name>" }`, the same `policy` and `category` as the core's entry. `pnpm check:clients` then shows what each client would install.
5. **Document it.** Add a row to [Available extensions](#available-extensions) here and to the Extensions table in the [root README](../README.md#extensions), and add a changeset for the first release.
6. **Prepare the install repository.** Grant the `EXTENSION_SYNC_TOKEN` account contents and pull-request write access to it. Check that it holds no agent-skill directories the Skills CLI would also offer. A new npm package name may need its first publish done by hand before npm will let you configure a trusted publisher for it.

`pnpm test` then holds the new extension to every rule in [the contract](#the-contract-between-an-extension-and-the-core-library). The design behind this pattern is recorded in the OpenSpec change `separate-uag-extension`.
