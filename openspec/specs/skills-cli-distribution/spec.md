# skills-cli-distribution Specification

## Purpose
Defines the skills-CLI install route: the repository installable with one command, skills landing in the universal directory rather than a per-client one, documentation that leads with the command that works everywhere, and an install that offers the Form.io library and nothing else.

## Requirements

### Requirement: The repository is installable with the skills CLI

`npx skills add formio/ai` SHALL discover the Form.io skill library without any additional flag — no `--full-depth`, no explicit skill path. Discovery SHALL come from the plugin marketplace manifest at `.claude-plugin/marketplace.json`, whose core entry SHALL declare a repository-relative `source` of `./plugins/formio-ai`; the `skills` CLI reads skill paths declared in a plugin marketplace manifest, and `plugins/formio-ai/skills/` is not one of the locations it searches by default. Because the CLI reads only entries whose `source` is a path, an extension listed with an `npm` source SHALL NOT be offered by this command.

Before this requirement the same command discovered only the repository's internal `openspec-*` and `tdd-*` tooling, which is a defect visible to any developer who tries it.

#### Scenario: Marketplace entry declares the plugin directory

- **WHEN** `.claude-plugin/marketplace.json` is parsed
- **THEN** its `formio-ai` entry has `source` equal to `./plugins/formio-ai`

#### Scenario: Only the Form.io library is offered for install

- **WHEN** the `skills` CLI lists this repository's skills
- **THEN** every skill offered belongs to the Form.io core library
- **AND** no `openspec-*` or `tdd-*` skill is offered, because discovery is additive with `.claude/skills/` and the CLI's `-s` flag takes exact names rather than globs — so excluding them cannot be done at install time
- **AND** no skill under `plugins/formio-ai-*/` is offered

#### Scenario: Every shipped skill is discoverable from the declared path

- **WHEN** the `skills` path declared by `plugins/formio-ai/.cursor-plugin/plugin.json` is resolved from the plugin root
- **THEN** every top-level skill in the library is an immediate child containing a `SKILL.md`
- **AND** the `formio-angular` and `formio-react` branch documents ship inside their skills' directories, at `resources/RESOURCES.md` and `embed/EMBED.md`, and none is offered as a skill

#### Scenario: No skill is exposed through a symlink

- **WHEN** every `SKILL.md` under `plugins/formio-ai/skills/` is examined
- **THEN** no path component leading to it is a symbolic link

#### Scenario: An existing install updates across the move

- **WHEN** a project installed the library with `npx skills add formio/ai` from a commit before the move and runs `npx skills update` after it
- **THEN** every installed skill updates to the moved copy without being reinstalled by hand

### Requirement: Skills install to the universal directory, not per client

Installation via the `skills` CLI SHALL land the library in the consumer project's `.agents/skills/`, which serves Cursor, Codex, and GitHub Copilot from one copy, with Claude Code symlinked to the same files. The library SHALL NOT require a per-client copy, and no skill SHALL depend on being read from a client-specific path.

#### Scenario: No skill references a client-specific skills directory

- **WHEN** every `SKILL.md` and reference document under `plugins/formio-ai/skills/` is searched for the literal strings `.claude/skills/`, `.cursor/skills/`, and `.github/skills/`
- **THEN** no live instruction depends on one — any occurrence is in an eval runbook describing how to reproduce a benchmark

### Requirement: Documentation leads with one command that works everywhere

`README.md` SHALL open its quickstart with `npx skills add formio/ai` followed by describing what you want in plain language — the route that works in every skills-capable agent with nothing hosted beyond the GitHub repository. It SHALL state that the MCP server is connected on first use by the `formio-mcp-setup` skill, and SHALL NOT ask the reader to hand-write an MCP configuration file.

Below the quickstart, `README.md` SHALL carry an install matrix with a row per client that has a marketplace (Claude Code, Cursor, GitHub Copilot CLI, VS Code, Codex), stating that a plugin install wires skills and the MCP server together. The matrix SHALL make clear that the two routes are alternatives, not steps: a plugin install needs no `skills add`, and `skills add` needs no plugin.

Each row SHALL name its one-step install command once `pnpm check:clients` resolves that client's install from this repository. Hand verification in a client MAY follow, by a maintainer or a contributor: until every client has had it, the install section SHALL say which installs are verified end to end and SHALL ask readers to report a failing install as an issue.

The `skills` CLI installs skills only — the string `mcp` does not appear anywhere in it. Documentation SHALL NOT imply otherwise.

#### Scenario: Quickstart is two lines and no config file

- **WHEN** the README quickstart is read
- **THEN** it shows `npx skills add formio/ai` and then a plain-language prompt
- **AND** it does not instruct the reader to create `.mcp.json` or any other MCP configuration file by hand

#### Scenario: Matrix covers every client with a marketplace

- **WHEN** the README install matrix is read
- **THEN** it has a row for each of Claude Code, Cursor, GitHub Copilot CLI, VS Code, and Codex
- **AND** each of those clients has an install section below the matrix naming its one-step plugin install
- **AND** the matrix has a row for any other skills-capable agent naming the `skills add` route

#### Scenario: The two routes are presented as alternatives

- **WHEN** the README describes both routes
- **THEN** it states that a plugin install already includes the skills and the MCP server
- **AND** that the `skills add` route relies on `formio-mcp-setup` to connect the server on first use

#### Scenario: Skills-only scope of the CLI is explicit

- **WHEN** the README describes `npx skills add formio/ai`
- **THEN** it states that the command installs skills and does not itself configure any MCP server

#### Scenario: Unverified installs are named and reports invited

- **WHEN** the install section's text before the first client subsection is read
- **THEN** it says which client installs are verified end to end and names `pnpm check:clients`
- **AND** it links the repository's issue tracker for reporting an install that fails

### Requirement: The install offers the Form.io library and nothing else

The repository SHALL NOT track the OpenSpec-generated skill mirrors — `.claude/skills/openspec-*`, `.claude/skills/tdd-*`, and the `.cursor/skills/` and `.github/skills/` copies — because `skills` CLI discovery is additive across a repository's agent directories and cannot be filtered at install time. `.gitignore` SHALL cover those paths, and `CONTRIBUTING.md` SHALL tell contributors to regenerate them with the OpenSpec CLI, which is already a documented prerequisite.

The `.claude/skills/formio-*` symlinks SHALL remain tracked: they are how this repository's own Claude Code sessions load the library, and the `skills` CLI ignores them because it does not follow symlinks during discovery. A core skill's symlink points into `plugins/formio-ai/skills/`; an extension skill's symlink points into `plugins/formio-ai-<name>/skills/`.

`npx skills add formio/ai` SHALL offer the core library only. `.claude-plugin/marketplace.json` in this repository SHALL list `formio-ai` as its only entry with a relative-path `source` (`./plugins/formio-ai`), and SHALL list each extension as its own plugin entry with an object `source` of type `npm`. The `skills` CLI reads only string `source` values and skips object ones (verified in `skills` 1.10.1), so the extension entries reach Claude Code's marketplace without returning an extension's description to every default skills-CLI install. A skills-CLI user installs an extension from its own install repository.

#### Scenario: No generated mirror is tracked

- **WHEN** the repository's tracked files are listed
- **THEN** no path under `.claude/skills/openspec-*`, `.claude/skills/tdd-*`, `.cursor/skills/`, or `.github/skills/` appears

#### Scenario: Ignore rules cover the generated mirrors

- **WHEN** `.gitignore` is inspected
- **THEN** it covers each of those paths

#### Scenario: The dev symlinks survive

- **WHEN** the repository's tracked files are listed
- **THEN** `.claude/skills/formio-application` and its siblings are still tracked as symlinks into `plugins/formio-ai/skills/`
- **AND** `.claude/skills/formio-uag` is tracked as a symlink into `plugins/formio-ai-uag/skills/`

#### Scenario: Contributors are told how to regenerate

- **WHEN** `CONTRIBUTING.md` is read
- **THEN** it explains that the OpenSpec skill mirrors are generated, not committed, and names the command that recreates them

#### Scenario: Only the core plugin has a relative source

- **WHEN** `.claude-plugin/marketplace.json` is parsed
- **THEN** exactly one entry has a string `source`: `formio-ai`, with `source` `./plugins/formio-ai`
- **AND** every other entry is an extension whose `source` is an object of type `npm`

#### Scenario: Skills CLI offers core only

- **WHEN** `npx skills add formio/ai` lists the repository's skills
- **THEN** no extension skill is offered

### Requirement: Shipped markdown names no repository path

No markdown file under `plugins/formio-ai/skills/` or `plugins/formio-ai-*/skills/` SHALL contain `plugins/formio-ai`, `plugin/skills/` or `extensions/`. A file another file must load, or a link between files of one skill, SHALL be a path relative to the file that names it, because an installed skill lives outside this repository's layout. A link between two core skills MAY be relative; a reference from an extension to a core skill SHALL be the skill's name.

#### Scenario: Repository prefix is refused

- **WHEN** every markdown file under `plugins/formio-ai/skills/` and `plugins/formio-ai-*/skills/` is searched for `plugins/formio-ai`, `plugin/skills/` and `extensions/`
- **THEN** no match is found
