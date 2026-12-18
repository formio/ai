## MODIFIED Requirements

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
