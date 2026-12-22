## MODIFIED Requirements

### Requirement: The planner plans a change against an existing project

`formio-resource-planner` SHALL support a change mode, entered when it is given a baseline template (the project's current export or its current tag's template). In change mode Phase A presents the existing resources and roles from the baseline and marks what the change adds or modifies; Phase B SHALL append a dated change section to `template.md` and emit `changes.json`, which holds, in the template's own shape, only the roles, resources, forms, and actions the change creates, plus an `updates` list naming each existing form to change and the components or settings to add or alter, and an `updateActions` list naming each existing action to change and the properties that change. `changes.json` SHALL carry no top-level `access`, SHALL reference existing resources and roles by their machine names in the baseline, and SHALL NOT repeat an unchanged entity. The planner SHALL NOT emit a template meant for `project_import` in change mode.

#### Scenario: Also track vendors

- **WHEN** the planner is given a baseline with `user` and `order` resources and asked to also track vendors on orders
- **THEN** `changes.json` creates a `vendor` resource and lists an update to `order` adding a select referencing `vendor`
- **AND** it carries no `access` key and does not repeat `user`

## ADDED Requirements

### Requirement: Definition access covers every declared role

The planner SHALL grant `read_all` in every form's and resource's `access`, and in the template's top-level `access`, to every role in `roles`, custom roles included, unless the plan calls for a definition that is not world-readable. A signed-in user holds only the roles on their own record, and an import adds no role to a list.

#### Scenario: A custom persona

- **WHEN** a template declares `salesRep` beside the base roles
- **THEN** `salesRep` is in `read_all` of the project and of every form and resource
