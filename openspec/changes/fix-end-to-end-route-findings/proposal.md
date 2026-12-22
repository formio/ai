## Why

Two applications were built end to end with the published `@formio/ai` 1.3.0 skills: a React front end on a project built in the portal, and a Vue application on an empty project. Both routes worked, but the React application showed an error in place of an empty list and blank icons, each from a fact the skills did not state. The agents also wrote code without showing a file plan, and adopted a project without writing `template.md`.

## What Changes

- The API, SDK and React kernel references say that a `skip` past the last record answers 416.
- React and plain-renderer setups load Bootstrap Icons, the default icon set.
- Adoption hands off with both planner files on disk, asks for a test account, and keeps the file plan's own approval.

## Capabilities

### New Capabilities

### Modified Capabilities

- `formio-application-skill`, `formio-resource-kernel`, `formio-react-skill`

## Impact

- `plugins/formio-ai/skills/` and one new test file in `packages/skill-tests/`.
