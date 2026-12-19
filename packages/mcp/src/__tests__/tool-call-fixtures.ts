// A valid call for every registered tool, shared by the suites that drive the whole
// registry: each project-scoped call fails NOT_CONFIGURED on UNCONFIGURED before any
// request, and each local call fails on its own input or on an unreadable map.

export const UNCONFIGURED = '/workspace/every-tool-unconfigured';
const FORM_ID = '67890abcdef012345678abcd';
const OBJECT_ID = '69d68310040fa2cea2572945';
const ACTION = { name: 'email', title: 'Email', handler: ['after'], method: ['create'] };

// The project-scoped tools fail on a directory with no project, before any request.
export const PROJECT_SCOPED: Record<string, Record<string, unknown>> = {
  form_create: { form: { title: 'T', name: 't', path: 't', components: [] } },
  form_get: { formIdOrPath: 'contact' },
  form_list: {},
  form_revision_get: { formIdOrPath: 'contact', version: '1' },
  form_revision_list: { formIdOrPath: 'contact' },
  form_update: { formId: FORM_ID, form: { components: [] }, note: 'n' },
  form_publish: { formId: FORM_ID, note: 'n' },
  form_revert: { formId: FORM_ID, version: '1', note: 'n' },
  project_export: {},
  project_tag_list: {},
  project_tag_create: { tag: '1.0.0', description: 'd' },
  project_import: { template: { forms: {}, resources: {} } },
  role_create: { role: { title: 'R' } },
  role_list: {},
  role_update: { roleId: OBJECT_ID, role: { title: 'R' } },
  action_type_list: { formId: FORM_ID },
  action_type_get: { formId: FORM_ID, actionName: 'email' },
  action_create: { formId: FORM_ID, action: ACTION },
  action_list: { formId: FORM_ID },
  action_get: { formId: FORM_ID, actionId: OBJECT_ID },
  action_update: { formId: FORM_ID, actionId: OBJECT_ID, action: ACTION },
  action_delete: { formId: FORM_ID, actionId: OBJECT_ID },
};

// The local tools make no request; each fails on its own input or on an unreadable
// project map.
export const LOCAL: Record<string, { args: Record<string, unknown>; unreadableMap?: boolean }> = {
  project_set: { args: { projectUrl: 'not a url', cwd: UNCONFIGURED } },
  project_get: { args: { cwd: UNCONFIGURED }, unreadableMap: true },
  server_status: { args: { cwd: UNCONFIGURED }, unreadableMap: true },
};
