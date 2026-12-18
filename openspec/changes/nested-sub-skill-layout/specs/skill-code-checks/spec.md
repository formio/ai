## MODIFIED Requirements

### Requirement: Skill code examples match the installed packages

`packages/skill-tests` SHALL check the fenced code examples in `formio-sdk`, `formio-form`, and `formio-react`'s embed branch (`formio-react/embed/`): every name an example imports from `@formio/js`, `@formio/js/utils`, `@formio/core`, or `@formio/react` SHALL be one that installed package exports, and every `formio-sdk` TypeScript example that is self-contained SHALL type-check against the installed `@formio/js` for wrong names (undeclared names, missing exports, unresolved modules, missing members of imported objects), and every `Formio.<member>` and `Utils.<member>` an example reads SHALL exist on the installed package's objects at run time. An example that is deliberately a fragment SHALL be marked so the check skips it.

#### Scenario: A non-existent export fails

- **WHEN** an example imports a name `@formio/js` does not export
- **THEN** the check fails naming the document, the example, and the name

#### Scenario: A made-up static fails

- **WHEN** a `formio-sdk` example calls `Formio.login`, which the installed `@formio/js` does not have
- **THEN** the member check fails naming the example and the member
