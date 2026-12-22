## ADDED Requirements

### Requirement: Approval of the plan is not approval of the files

The adoption route and the route for a framework outside the registry SHALL each say that agreeing to a Resource Map or an import does not approve the file plan. The adoption route SHALL hand off only with `template.md` and `template.json` on disk.

#### Scenario: The user confirms the map and the screens

- **WHEN** a user adopting a project confirms the map in the same reply that answers other questions
- **THEN** the agent writes `template.md`, hands off, and the file plan is shown for approval before code is written
