## MODIFIED Requirements

### Requirement: The install offers the Form.io library and nothing else

The repository SHALL NOT track the OpenSpec-generated skill mirrors — `.claude/skills/openspec-*`, `.claude/skills/tdd-*`, and the `.cursor/skills/` and `.github/skills/` copies — because `skills` CLI discovery is additive across a repository's agent directories and cannot be filtered at install time. `.gitignore` SHALL cover those paths, and `CONTRIBUTING.md` SHALL tell contributors to regenerate them with the OpenSpec CLI, which is already a documented prerequisite.

The `.claude/skills/formio-*` symlinks SHALL remain tracked: they are how this repository's own Claude Code sessions load the library, and the `skills` CLI ignores them because it does not follow symlinks during discovery. A core skill's symlink points into `plugin/skills/`; an extension skill's symlink points into `extensions/<name>/skills/`.

`npx skills add formio/ai` SHALL offer the core library only. `.claude-plugin/marketplace.json` in this repository SHALL list `formio-ai` as its only entry with a relative-path `source` (`./plugin`), and SHALL list each extension as its own plugin entry with an object `source` of type `npm`. The `skills` CLI reads only string `source` values and skips object ones (verified in `skills` 1.10.1), so the extension entries reach Claude Code's marketplace without returning an extension's description to every default skills-CLI install. A skills-CLI user installs an extension from its own install repository.

#### Scenario: No generated mirror is tracked

- **WHEN** the repository's tracked files are listed
- **THEN** no path under `.claude/skills/openspec-*`, `.claude/skills/tdd-*`, `.cursor/skills/`, or `.github/skills/` appears

#### Scenario: Ignore rules cover the generated mirrors

- **WHEN** `.gitignore` is inspected
- **THEN** it covers each of those paths

#### Scenario: The dev symlinks survive

- **WHEN** the repository's tracked files are listed
- **THEN** `.claude/skills/formio-application` and its siblings are still tracked as symlinks into `plugin/skills/`
- **AND** `.claude/skills/formio-uag` is tracked as a symlink into `extensions/uag/skills/`

#### Scenario: Contributors are told how to regenerate

- **WHEN** `CONTRIBUTING.md` is read
- **THEN** it explains that the OpenSpec skill mirrors are generated, not committed, and names the command that recreates them

#### Scenario: Only the core plugin has a relative source

- **WHEN** `.claude-plugin/marketplace.json` is parsed
- **THEN** exactly one entry has a string `source`: `formio-ai`, with `source` `./plugin`
- **AND** every other entry is an extension whose `source` is an object of type `npm`

#### Scenario: Skills CLI offers core only

- **WHEN** `npx skills add formio/ai` lists the repository's skills
- **THEN** no extension skill is offered

### Requirement: Shipped markdown names no repository path

No markdown file under `plugin/skills/` or `extensions/*/skills/` SHALL contain `plugin/skills/` or `extensions/`. A file another file must load, or a link between files of one skill, SHALL be a path relative to the file that names it, because an installed skill lives outside this repository's layout. A link between two core skills MAY be relative; a reference from an extension to a core skill SHALL be the skill's name.

#### Scenario: Repository prefix is refused

- **WHEN** every markdown file under `plugin/skills/` and `extensions/*/skills/` is searched for `plugin/skills/` and `extensions/`
- **THEN** no match is found
