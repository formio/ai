// Statements an agent copies or acts on while it builds, changes or adopts a project,
// checked against the Form.io server and the published client packages.
//
// Sources (nirvana, apps/): formio/src/middleware/permissionHandler.js (a request with no
// user gets the `default` role; a signed-in one gets only the roles on its own record),
// formio/src/middleware/bootstrapFormAccess.js (a form saved with no `access` gets
// `read_all` for every role — an imported one never does), formio/src/resources/
// FormResource.js (a created form gets a default Save action).
// Packages: create-vite 9.4 (cancels in a non-empty directory), @formio/react 6.2
// (`onFormReady` is in the create effect's dependencies), @formio/angular 11
// (`formio-grid` filters only by its `query` input, read when `src` is set).

import { describe, expect, it } from 'vitest';
import { exampleUnder, readSkillFile as read, section } from './skill-text.js';

describe('the default role is the role of anonymous requests', () => {
  it.each([
    'formio-api/references/project-roles.md',
    'formio-schema/references/project/project-access.md',
  ])('%s', (path) => {
    const text = read(path);
    expect(text).not.toMatch(/assigned to every new authenticated user/);
    expect(text).not.toMatch(/assigned by default to new users/);
    expect(text).toMatch(/`default`[^\n]*not signed in[^\n]*[Ee]xactly one role/);
  });
});

describe('runtime-custom-users.md', () => {
  const doc = read('formio-api/references/runtime-custom-users.md');

  interface Sample {
    components: Array<{ type: string; protected?: boolean }>;
  }

  it('protects every password component it shows', () => {
    const samples = [
      '### POST {projectUrl}/form',
      '### POST {projectUrl}/form (Employee Login Form)',
    ].map((heading) => JSON.parse(exampleUnder(doc, heading)) as Sample);
    const passwords = samples.flatMap(({ components }) =>
      components.filter(({ type }) => type === 'password')
    );
    expect(passwords).toHaveLength(3);
    expect(passwords.filter((component) => component.protected !== true)).toEqual([]);
  });

  it('grants anonymous sign-in through submissionAccess', () => {
    const update = section(doc, '### PUT {projectUrl}/:employeeLoginFormPath');
    expect(update).toMatch(/`submissionAccess`[^\n]*`create_own`/);
    expect(update).not.toMatch(/`access` array[^\n]*`create_own`/);
  });
});

describe('the Save action form_create adds', () => {
  const change = read('formio-application/CHANGE.md');

  it('is reconciled with the plan rather than duplicated', () => {
    const apply = section(change, '## Step 3 — apply the change plan');
    expect(apply).toMatch(/`action_list`/);
    expect(apply).toMatch(/`action_update`/);
    expect(apply).toMatch(/`action_delete`/);
    expect(apply).toMatch(/never `action_create` a second Save/i);
  });

  it('is reconciled when a full template is created form by form', () => {
    const emission = read('formio-resource-planner/references/phase-b-emission.md');
    expect(emission).toMatch(/`form_create`[^\n]*adds a default Save/);
  });
});

describe('a change plan can alter an existing action', () => {
  it('the planner emits updateActions and CHANGE.md applies it', () => {
    const plan = read('formio-resource-planner/references/change-plan.md');
    expect(plan).toMatch(/"updateActions"/);
    expect(plan).toMatch(/- \*\*`updateActions`\*\*/);
    expect(read('formio-application/CHANGE.md')).toMatch(/`updateActions`/);
  });
});

describe('no build step sends raw HTTP', () => {
  it('IMPORT.md sends the public configuration to the portal', () => {
    const imported = read('formio-application/IMPORT.md');
    expect(imported).not.toMatch(/PUT <projectUrl>|`PUT` the merged config/);
    expect(imported).not.toMatch(/`config` merges into/);
    expect(imported).toMatch(/Public Configurations/);
  });

  it('IMPORT.md imports by path', () => {
    expect(read('formio-application/IMPORT.md')).toMatch(/templatePath:/);
  });

  it('the planner offers no curl fallback', () => {
    const emission = read('formio-resource-planner/references/phase-b-emission.md');
    expect(emission).not.toMatch(/curl/);
    expect(emission).not.toMatch(/REST fallback/);
  });

  it('platform-projects.md says who sends the requests it documents', () => {
    const preference = section(
      read('formio-api/references/platform-projects.md'),
      '## MCP Tool Preference'
    );
    expect(preference).not.toMatch(/use the HTTP endpoint directly/);
    expect(preference).toMatch(/portal/);
  });

  it('action-types.md warns that a config update replaces the stored object', () => {
    const tokens = section(
      read('formio-actions/references/action-types.md'),
      '### config tokens — require project public configuration'
    );
    expect(tokens).toMatch(/Public Configurations/);
    expect(tokens).toMatch(/replaces/);
  });
});

describe('a project built in the portal can get a front end', () => {
  const adopt = read('formio-application/references/adopt-existing-project.md');

  it('derives the planner pair from the project and imports nothing', () => {
    expect(adopt).toMatch(/`project_export`/);
    expect(adopt).toMatch(/`template\.md`/);
    expect(adopt).toMatch(/never (call|calls) `project_import`/i);
    expect(adopt).toMatch(/importStatus: 'adopted'/);
    expect(adopt).toMatch(/`newResourceNames`/);
  });

  it.each([
    'formio-application/SKILL.md',
    'formio-application/INTENT.md',
    'formio-application/FRAMEWORK.md',
  ])('%s links it', (path) => {
    expect(read(path)).toMatch(/references\/adopt-existing-project\.md/);
  });

  it.each(['formio-angular/SKILL.md', 'formio-react/SKILL.md'])(
    '%s hands a project with no planner files to it',
    (path) => {
      expect(read(path)).toMatch(/adopts? (it|the project)/);
    }
  );
});

describe('the framework is settled before anything is changed', () => {
  it('INTENT.md checks it at Step 1', () => {
    const check = section(
      read('formio-application/INTENT.md'),
      '## Check the framework before planning'
    );
    expect(check).toMatch(/Next\.js/);
    expect(check).toMatch(/Vue/);
    expect(check).toMatch(/before Step 2/);
  });

  it('FRAMEWORK.md routes a framework outside the registry', () => {
    const generic = section(
      read('formio-application/FRAMEWORK.md'),
      '## A framework outside the registry'
    );
    expect(generic).toMatch(/`@formio\/js`/);
    expect(generic).toMatch(/formio-sdk/);
    expect(generic).toMatch(/formio-form/);
  });
});

describe('formio-react/BOOTSTRAP.md scaffolds beside the planner files', () => {
  it('uses a temporary directory and never --overwrite', () => {
    const create = section(read('formio-react/BOOTSTRAP.md'), '## 1. Create the workspace');
    expect(create).toMatch(/npm create vite@latest/);
    expect(create).toMatch(/temporary directory/);
    expect(create).toMatch(/[Nn]ever pass `--overwrite`/);
    expect(create).toMatch(/template\.json/);
    expect(create).toMatch(/formio\.json/);
  });
});

describe('onFormReady keeps one identity across renders', () => {
  it.each(['lifecycle.md', 'environments.md', 'control.md', 'mounting.md'])(
    '%s passes no inline handler',
    (name) => {
      expect(read(`formio-react/embed/references/${name}`)).not.toMatch(/onFormReady=\{\(/);
    }
  );

  it('lifecycle.md says why', () => {
    expect(read('formio-react/embed/references/lifecycle.md')).toMatch(
      /`onFormReady`[^\n]*identity|identity[^\n]*`onFormReady`/
    );
  });
});

describe('the Angular join grid is filtered to its parent', () => {
  const doc = read('formio-angular/resources/references/resource-module-patterns.md');

  // The grid loads when `src` is set and ignores a later change of `query`, and the
  // base component sets `gridSrc` only once `gridQuery` holds the parent.
  it('binds the source and query the base component prepares', () => {
    const grids = doc.match(/<formio-grid\s[^>]*>/g) ?? [];
    expect(grids.length).toBeGreaterThan(0);
    expect(grids.filter((grid) => !grid.includes('[src]="gridSrc" [query]="gridQuery"'))).toEqual(
      []
    );
  });

  it('imports the module that declares it', () => {
    expect(doc).toMatch(/import \{ FormioGrid \} from '@formio\/angular\/grid'/);
  });
});
