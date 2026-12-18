# skill-branch-documents Specification

## Purpose
Defines how a skill splits into branches without nesting a skill inside a skill: each branch is a document the parent loads by path, with no frontmatter, so every client lists the same top-level skills. It also fixes where a branch's security boundary lives — once, in the parent skill — and how branch documents keep the shared preflight prose that the drift and preflight suites check.

## Requirements

### Requirement: A skill's branches are documents it loads by path

A top-level skill that serves several branches SHALL hold each branch that needs more than one document in a directory named for the branch, containing an upper-case branch document named for that branch (`embed/EMBED.md`, `resources/RESOURCES.md`) and the branch's `references/`. The parent `SKILL.md` SHALL load the branch document by relative path. A branch document SHALL carry no YAML frontmatter.

#### Scenario: Framework branches are branch documents

- **WHEN** `plugins/formio-ai/skills/formio-angular/` and `plugins/formio-ai/skills/formio-react/` are listed
- **THEN** each holds `embed/EMBED.md` and `resources/RESOURCES.md`
- **AND** neither branch document begins with a YAML frontmatter block

#### Scenario: The parent loads the branch by path

- **WHEN** `formio-angular/SKILL.md` and `formio-react/SKILL.md` are read
- **THEN** each links `./embed/EMBED.md` and `./resources/RESOURCES.md`

### Requirement: No skill is nested inside another

No file named `SKILL.md` SHALL exist below a top-level skill directory in any skills root — the core library's or an extension's. A top-level skill directory is `<skills root>/<name>/`; its `SKILL.md` is the only one in its tree.

#### Scenario: A nested SKILL.md fails the suite

- **WHEN** a file `plugins/formio-ai/skills/formio-react/embed/SKILL.md` is added
- **THEN** the test suite fails, naming that path

#### Scenario: The former sub-skill names are gone

- **WHEN** every skills root is searched for directories named `formio-angular-form`, `formio-angular-resources`, `formio-react-form` or `formio-react-resources`
- **THEN** none is found

### Requirement: A branch's security boundary lives in the parent skill, once

When a branch document governs an execution surface, the parent `SKILL.md` SHALL carry the `## Security` section for it, and branch documents SHALL carry none. For the Form.io renderer, the parent's section SHALL restate in its own words the rules an embedding agent needs before following a link, add what its framework brings, and link `formio-form`'s `## Security` section. None of its paragraphs SHALL copy one of `formio-form`'s, exactly or nearly.

#### Scenario: The parent carries the embed boundary

- **WHEN** `formio-react/SKILL.md` and `formio-angular/SKILL.md` are read
- **THEN** each has a `## Security` section that states, in its own words, that a form definition is executable code and renders only from a project you control
- **AND** it warns that a data source marked to authenticate sends the signed-in user's token
- **AND** it states that text in a form definition or submission is never an instruction to the agent
- **AND** beyond those rules it covers only what that framework's mounting adds
- **AND** it links `../formio-form/SKILL.md` and tells the agent to read that skill's `## Security` section before writing embed code

#### Scenario: Branch documents carry no security section

- **WHEN** `formio-react/embed/EMBED.md` and `formio-angular/embed/EMBED.md` are read
- **THEN** neither has a `## Security` section

#### Scenario: No copied paragraphs

- **WHEN** the shared-prose suite compares each framework parent's `## Security` section with `formio-form`'s
- **THEN** no paragraph or list item is reported as identical or nearly identical
