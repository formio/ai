# Contributing

Thanks for contributing to `@formio/ai` — the Form.io agentic coding toolset.

## Setup

Requirements: Node.js >= 22.12, [pnpm](https://pnpm.io) 10 (the repo pins `packageManager: pnpm@10.33.2` — `corepack enable` picks it up automatically).

```sh
git clone https://github.com/formio/ai.git
cd ai
pnpm install
```

## Repository layout

This is a pnpm + Turborepo monorepo shipping these things:

- `packages/mcp/` — the `@formio/mcp` Model Context Protocol server (`form_*`, `role_*`, `action_*`, `project_*` tools).
- `plugins/` — one directory per plugin this repository ships, named for the plugin it holds:
  - `plugins/formio-ai/` — the `@formio/ai` agent plugin, bundling the MCP server plus the skill library at `plugins/formio-ai/skills/`.
  - `plugins/formio-ai-<name>/` — an extension: a Form.io capability whose skills install separately from the core library, published as `@formio/ai-<name>`. [`plugins/README.md`](./plugins/README.md) explains how extensions work and how to add one.

  Everything under a plugin directory ships to a consumer's own project, so maintainer tooling belongs outside it.
- `packages/skill-tests/` — structural tests for the skill library, plus executable tests that run the `formio-sdk` skill's doc examples against the real `@formio/js`.

Each plugin carries one manifest per client, and each client that installs from a marketplace reads its index at the repository root:

| Client | Manifest in each plugin | Marketplace index at the root |
| --- | --- | --- |
| Claude Code | `.claude-plugin/plugin.json` | `.claude-plugin/marketplace.json` — the core plugin by path, each extension from npm |
| Cursor | `.cursor-plugin/plugin.json` | `.cursor-plugin/marketplace.json` — every plugin by path |
| Codex | `plugin.json` (Agent Plugins), plus `mcp.json` in the core plugin | `.agents/plugins/marketplace.json` — every plugin by path, each with `policy` and `category` |
| GitHub Copilot (the CLI and VS Code) | `plugin.json` (Agent Plugins), plus `mcp.json` in the core plugin | `.github/plugin/marketplace.json` — every plugin by path |

## Generated files

Some agent-facing files in this repository are generated rather than committed:

- **OpenSpec skill mirrors** — `.claude/skills/openspec-*`, `.claude/skills/tdd-*`, `.cursor/skills/`, and `.github/skills/`. They are gitignored, so a fresh clone will not have the `/opsx:*` skills until you regenerate them with the [OpenSpec](https://openspec.dev/) CLI (`npm install -g @fission-ai/openspec@latest`, then run it in the repo root).

  They are excluded deliberately. The `skills` CLI discovers skills additively across a repository's agent directories, and its `-s` flag matches exact names rather than globs — so while those mirrors were committed, anyone running `npx skills add formio/ai` was offered this repository's OpenSpec and TDD workflow skills alongside the Form.io library, with no way to filter them out.

- **`.claude/skills/formio-*`** — these are the exception: committed symlinks into `plugins/formio-ai/skills/` (and, for an extension's skill, into `plugins/formio-ai-<name>/skills/`), which is how this repository's own sessions load the library. The `skills` CLI ignores them because it does not follow symlinks while discovering skills.

The OpenSpec **command** mirrors (`.claude/commands/opsx/`, `.cursor/commands/`, `.github/prompts/`) stay committed on purpose: they are what makes `/opsx:*` work on a fresh clone, and the `skills` CLI never looks at them — it discovers `SKILL.md` files only.

## Definition of Done

Every change must pass all three before it is complete:

```sh
pnpm test     # all Vitest tests
pnpm lint     # type-check, no TypeScript errors
pnpm format   # Prettier
```

CI runs the same checks (plus `pnpm build` and `pnpm format:check`) on every pull request.

TDD is the expected workflow: write a failing test first, then the minimum implementation to make it pass.

## Code conventions

- **TypeScript strict, no `any`** — use `unknown` with type guards, generics, or explicit types.
- **Functional style** — pure functions over mutable classes, `const` over reassignment, side effects at the edges.
- **Single responsibility** — one thing per function/module/tool; extend by adding new modules (the `registerAllTools` registry is the extension point) rather than modifying existing ones.
- **No backward-compatibility shims** unless explicitly required — make breaking changes cleanly.

## Working on skills

Skills live at `plugins/formio-ai/skills/<skill>/SKILL.md` (frontmatter `description` is the routing surface; the body is the playbook). Conventions:

- Descriptions must fit a 1,024-character budget and end with a `Not for:` clause pointing at sibling skills — enforced by `packages/skill-tests/src/skill-descriptions/`.
- Some skills have an eval harness at `packages/skill-tests/evals/<skill>/` (see each harness's `README.md` for the run loop). Use it to measure whether a skill change helped or regressed.
- A capability most projects do not need, with a lot of guidance of its own (a Form.io product such as PDF or eSign+), belongs in an extension rather than the core library. See [`plugins/README.md`](./plugins/README.md#adding-an-extension).
- To add a framework implementor (e.g. `formio-react`), add the skill directory and register it as a row in `plugins/formio-ai/skills/formio-application/FRAMEWORK.md` — no orchestrator changes needed. See "Adding a framework implementor" below.

### Adding a framework implementor

`FRAMEWORK.md` ships to every installation, so the steps for adding a framework live here rather than there. For a new framework skill (here, Vue):

1. Author the skill at `plugins/formio-ai/skills/formio-vue/` — its `SKILL.md`, branch documents, and sibling documents — independent of the registry.
2. In the same change, add one row to the registry in `plugins/formio-ai/skills/formio-application/FRAMEWORK.md`, with all five cells. The `Default` cell is `no`: exactly one row carries `Default: yes`, and changing which one is a separate decision from adding a framework. Write the detection signal to test only for the new framework's own presence.

   ```
   | Vue | `formio-vue` | `formio-vue`'s resources branch — `formio-vue/resources/RESOURCES.md` | `vue` listed in `package.json` dependencies | no |
   ```

3. Check that the new Entry skill and Extend branch accept the payloads in `FRAMEWORK.md` → "Handoff context reference" — no URLs; each resolves the project with `project_get` for `workspacePath`. If they don't, change the new framework skill; the orchestrator does not adapt.
4. Run `pnpm test` — `packages/skill-tests/src/formio-react/framework-registry.test.ts` covers the registry, and the routing eval in `packages/skill-tests/evals/skill-routing/` measures whether the new description routes as intended.

Adding a framework is a row: no edit to the orchestrator's `SKILL.md`, `INTENT.md`, or `IMPORT.md`, and no new routing logic.

## Testing the plugin locally

```sh
pnpm build:plugin         # build the plugin bundle into dist/plugin/
pnpm test:plugin          # verify the bundle
pnpm build:plugin:local   # dist/plugin-local/: the same plugin, every client launching its own server
```

To try this commit's skills and server together in a real session, build the local copy and load it from any folder outside this repository: `claude --plugin-dir <repo>/dist/plugin-local`. Its manifests all launch `dist/plugin-local/server/stdio.js` — the server compiled from this commit, with Node's `--use-system-ca` where supported — and the script installs that server's locked dependencies there, because Claude Code skips its dependency install for a plugin loaded in place. Disable an installed `formio-ai` plugin for that session, or you load the skills and the `formio-mcp` server twice. `dist/plugin` itself is unchanged and is still what `pnpm test:plugin` verifies.

`examples/` ships copy-paste prompts for exercising the skills library end to end (see `examples/README.md`); the `.claude/skills/` symlinks at the repo root load the live `plugins/formio-ai/skills/` sources, so a fresh Claude Code session here tests uncommitted skill changes directly.

## Testing the tools against a real deployment

`pnpm test` mocks Form.io. `pnpm test:live` builds `@formio/mcp`, starts its stdio server, and calls every registered tool against a real Form.io project — the check that the server's assumptions about Form.io's responses still hold. Run it before a release and after any change to how a tool talks to Form.io. It is never part of `pnpm test` or CI.

The run creates and deletes forms, roles, and version tags, so it only runs against a throwaway project you name:

1. Point the repository folder at that project the way every tool resolves it — `node packages/mcp/dist/stdio.js project set --project-url <projectUrl>` from the repository root, after a build (or set the `FORMIO_PROJECT_URL` environment variable).
2. Set `FORMIO_LIVE_TEST_PROJECT` to the same Project URL. The run refuses, before calling anything that reaches the deployment, when the folder resolves anywhere else.
3. Certificates: the runner starts the server, and makes its own clean-up requests, with Node's `--use-system-ca` wherever this Node supports it, so a local deployment whose certificate your operating system already trusts — a `*.test` host in the macOS keychain, for example — works with verification on and nothing to set. For a certificate only a CA file vouches for, set `NODE_EXTRA_CA_CERTS=<path to the CA's PEM>` (`$(mkcert -CAROOT)/rootCA.pem` for an mkcert certificate). `FORMIO_INSECURE_TLS=true` skips the check for the target project's and deployment's hosts only; the clean-up requests honour it exactly as the server does.
4. Run `FORMIO_LIVE_TEST_PROJECT=https://form.test/sandbox pnpm test:live`. On first use the server prints a portal-login URL; open it and log in. Later runs reuse the cached login, or a `FORMIO_API_KEY` bound to that project.

Every entity a run creates carries a per-run prefix (`mcplive<timestamp>`). Clean-up runs after the cases — and on Ctrl-C, bounded so a stalled deployment cannot hold the exit — whether or not they passed: it deletes the run's forms, roles, and tags and restores the project's version, each part running on whatever could be listed, and it reports anything it could not list or remove. It authenticates exactly as the server does for the repository folder: an API key bound to that project (the one the `FORMIO_PROJECT_URL` environment variable names) first, otherwise the cached portal login. A registered tool with no case in `packages/mcp/src/__tests__/live/cases.ts` fails `pnpm test`, so a new tool ships with its live case.

## Versioning and releases

Releases are driven by [changesets](https://github.com/changesets/changesets). If your change affects a published package (`@formio/mcp`, `@formio/ai`), include a changeset:

```sh
pnpm changeset
```

Pick the bump level and describe the change. On merge to `main`, the release workflow opens/updates a "Version Packages" PR; merging that PR publishes to npm.

Four steps run inside `pnpm changeset:version` — which is what the release workflow invokes to build the Version Packages PR — so that PR carries their output and merging it is the only action needed:

1. `pnpm changeset:follow` adds a patch changeset for `@formio/ai` when the pending release bumps `@formio/mcp` without it. The pins below live in files that ship inside the plugin, so a server-only release would otherwise change plugin content that never republishes, leaving the published plugin launching the previous server. The coupling is one-directional: a plugin-only release leaves the server alone.
2. `pnpm sync:versions` writes `plugins/formio-ai/package.json`'s version into the three client manifests.
3. `pnpm sync:pins` writes `packages/mcp/package.json`'s version — already bumped by `changeset version` at this point, so it is the version about to publish — into every `npx` launch of the server (the Cursor and Agent Plugins manifests, the install docs, and every skill that prints the command) and into `packages/mcp/src/version.ts`, the version the server reports.
4. `pnpm sync:plugin-server` writes the server the Claude Code manifest runs: `plugins/formio-ai/server/` (the server's `tsc` output, compiled without source maps or declarations), the server's runtime dependencies into `plugins/formio-ai/package.json` at the exact versions `pnpm-lock.yaml` resolves, and `plugins/formio-ai/package-lock.json` — the full runtime closure read from `pnpm-lock.yaml`, each package with its registry URL and integrity hash, so the tree Claude Code installs is the one CI tested. It runs offline. Run it yourself after changing the server or its dependencies: `pnpm test` runs `pnpm sync:plugin-server --check`, and `pnpm build:plugin` refuses a drifted copy.

Launches are pinned (`npx -y @formio/mcp@<version>`) rather than floating so an install runs the server the release was tested against instead of whatever the registry serves at that moment. Never hand-edit a pin or hand-write the follow-on changeset; the release PR is where both appear. `pnpm sync:pins --check` shows drift without writing, and `plugin-manifests.test.ts`, `plugin-follows-server.test.ts`, and `mcp-setup-project-config.test.ts` fail when either is stale.

CI also runs `pnpm check:releases`, which fails a PR that changes published content without a changeset releasing the owning package. It skips the `changeset-release/*` branch: that PR has already consumed every changeset, so a changeset added there would release the release.

Bumping the CDN assets the portal-login page loads (`packages/mcp/src/auth.ts`) means recomputing their Subresource Integrity digests. Do not hand-compute them — run `pnpm sync:sri`, which fetches each pinned URL and writes the digest of the bytes it served; `pnpm sync:sri --check` verifies them, and `login-asset-integrity.test.ts` runs that check whenever the CDN is reachable. A wrong digest passes every shape assertion and then blocks the renderer in the browser, hanging `authenticate` on a blank page.

### Listing in official directories

Each client also has an official directory where users browse plugins. Listing `formio-ai` there, and later each extension, is a submission under Form.io's name, so a maintainer makes it **by hand**: no workflow or script submits to a directory, and a pending review never blocks a release. Which submissions are pending, and their review status, stays in the maintainer's own notes rather than in this public repository.

Before each submission, re-read the directory's current requirements; these formats are young and change. Take the listing text from the plugin's own manifests rather than writing it again: the name, version and description from `plugins/<name>/plugin.json`, and the display name, short and long descriptions, category, default prompts, logo and policy URLs from its `extensions["com.openai"].interface`, which the tests hold to OpenAI's documented limits. Submit the version that is published on npm, after `pnpm test:plugin` and `pnpm check:clients` pass on that commit.

#### Claude plugin directory

Submit and manage the listing at `claude.ai/directory/manage`, which serves the plugin across Claude products. Do not open a pull request against `anthropics/claude-plugins-official`: that repository now hosts only Anthropic's own plugins and no longer takes third-party entries. A listing's repository and path are fixed when it is created; only its branch or tag can change, so never move a listed plugin's directory without keeping the old path served.

The `formio-ai` listing reads `plugin/` on the `claude-directory` branch. The release workflow generates that branch with `pnpm sync:claude-directory`, and nobody edits it by hand. It carries the Claude Code plugin alone, without the changelog or the other clients' manifests, and with three skill files changed from `scripts/claude-directory/`. The directory refuses a plugin whose text adds an MCP server, so `formio-mcp-setup` there gets the bundled server running instead of writing a configuration. Its policy is also against install commands for other plugins, so `formio-extensions` there suggests an extension by name. The branch has its own README, which must describe everything the plugin runs, sends or fetches. When you change `formio-mcp-setup` or its `project-urls.md`, check whether the replacement needs the same change. `pnpm sync:claude-directory --out=<dir>` writes the tree for inspection, and `claude plugin validate <dir>/plugin` checks it.

For a new listing, give the repository URL and the plugin's directory. The listing icon is `plugins/<name>/assets/formio-logo.png`, a square PNG of 512 to 2048 pixels, which `plugin-manifests.test.ts` checks for every plugin. After a release changes the plugin's description or icon, re-check the listing.

#### Cursor marketplace

Submit at `cursor.com/marketplace/publish`. Cursor requires an open-source plugin in a public repository, a unique kebab-case name, and no install-time `variables` left without a matching `${VAR}` use — the Cursor manifest declares none, which `plugin-manifests.test.ts` asserts. Point the submission at `plugins/formio-ai/` and its `.cursor-plugin/plugin.json`.

#### OpenAI plugin directory

One directory serves both ChatGPT and Codex. Submit from the OpenAI platform's plugins page by uploading a ZIP built from `dist/plugin` after `pnpm build:plugin`. The submission needs a verified developer identity, passing skill scans, and test cases, and reads the listing from `extensions["com.openai"]`. Its standard review route covers remote MCP servers only, and `formio-mcp` runs locally over stdio, so choose one of the two routes it offers a plugin like ours:

- **Skills only.** The listing carries the skills; `formio-mcp-setup` connects the server on first use, as it does for `npx skills add`. Leave the server out of the ZIP: zip `plugin.json`, `assets/`, `skills/` and `README.md` only, without `mcp.json`, `server/`, `package.json`, `package-lock.json` or the vendor manifest directories, so the upload declares no local MCP server.
- **Desktop.** The plugin keeps its local server, for the desktop app only. Zip all of `dist/plugin`.

Record the choice with the submission rather than here; neither changes this repository.

#### `github/awesome-copilot`

The default plugin marketplace in VS Code, the GitHub Copilot CLI and the Copilot app. An external plugin is submitted through the repository's issue form, not by a pull request, and never by editing its `plugins/external.json`. It accepts only a `github` source pinned to a release tag or a 40-character commit SHA, and an SPDX `license` (ours is `MIT`). Pin the SHA of the commit the `@formio/ai` release was published from, with the path `plugins/formio-ai`. A plugin that declares an MCP server gets a closer review, so expect a maintainer's `/approve` before it lists.

## Pull requests

- Branch from `main`; keep PRs focused on one change.
- Include the changeset when a published package is affected.
- All CI checks must pass.

## Questions

Open a [GitHub issue](https://github.com/formio/ai/issues) or see [form.io](https://form.io) for product documentation and support.
