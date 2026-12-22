---
'@formio/ai': minor
---

The skills cover more ways into a build. A Form.io project built in the portal can now get a front end: `formio-application` derives the planner files from the project instead of planning a new one. The framework is checked before anything is planned or changed, and a framework without a skill of its own (Vue, Svelte, Next.js) is built on `@formio/js` instead of ending in an unsupported branch.

Changes to an existing project now account for the Save action every new form starts with, and can alter an existing action. The planner grants every declared role, custom roles included, access to load form definitions. The React scaffold runs beside the planner's files, project configuration is set in the portal, and several examples and field descriptions in the Form.io API, schema, React and Angular references are corrected.
