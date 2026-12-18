## REMOVED Requirements

### Requirement: formio-actions hands Agent: Run task to formio-uag

**Reason**: `formio-uag` is no longer part of the core library, so a core skill naming it may send the agent to a skill that is not installed.
**Migration**: Replaced by "formio-actions hands Agent: Run task to the extension catalog", which routes through `formio-extensions`.

## ADDED Requirements

### Requirement: formio-actions hands Agent: Run task to the extension catalog

The `formio-actions` description's `Not for:` clause SHALL name `formio-extensions` for the UAG's "Agent: Run task" action, and its Action Types section SHALL state that Form.io's catalog does not list `agentRunTask`, that `action_create` refuses it, and that the UAG extension owns it, reached through `formio-extensions`. Neither SHALL name `formio-uag`.

#### Scenario: A Run task request without the extension

- **WHEN** the user asks to add an "Agent: Run task" action to a form and the UAG extension is not installed
- **THEN** `formio-extensions` activates, not `formio-actions`, and tells the user how to install the extension

#### Scenario: A Run task request with the extension

- **WHEN** the same request arrives and `formio-uag` is installed
- **THEN** `formio-uag` handles it, directly or through `formio-extensions`
