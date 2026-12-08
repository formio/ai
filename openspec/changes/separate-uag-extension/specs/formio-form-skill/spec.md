## REMOVED Requirements

### Requirement: formio-form hands agent work to formio-uag

**Reason**: `formio-uag` is no longer part of the core library.
**Migration**: Replaced by "formio-form hands agent work to the extension catalog".

## ADDED Requirements

### Requirement: formio-form hands agent work to the extension catalog

`formio-form`'s `SKILL.md` SHALL carry a section that keeps rendering for a person in `formio-form` and hands a form that fills itself in, a chat, or use by an AI agent to `formio-extensions`. Its description's `Not for:` clause SHALL name `formio-extensions` for agent-filled forms and chats, and the skill SHALL NOT name `formio-uag`.

#### Scenario: Prefill from a description

- **WHEN** an embed request asks for the form to fill itself in from what the person describes
- **THEN** the agent hands that part to `formio-extensions`
