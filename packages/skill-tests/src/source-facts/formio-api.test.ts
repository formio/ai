// Statements in `formio-api` that an agent acts on, checked against what the
// Form.io server does (nirvana `apps/formio`, `apps/formio-server`,
// `packages/resourcejs`) and against the tools the MCP server registers. Each test
// fails if the wrong statement comes back or the right one is deleted.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot, section, skillReader, skillsRoot } from './skill-text.js';

const skillDir = join(skillsRoot, 'formio-api');
const toolsDir = join(repoRoot, 'packages/mcp-server/src/tools');

const read = skillReader('formio-api');
const reference = (name: string): string => read(`references/${name}`);

function registeredTools(): string[] {
  return readdirSync(toolsDir)
    .filter((name) => name.endsWith('.ts'))
    .flatMap((name) => {
      const match = /registerTool\(\s*'([a-z_]+)'/.exec(readFileSync(join(toolsDir, name), 'utf8'));
      return match ? [match[1]] : [];
    });
}

describe('runtime authentication', () => {
  const runtimeAuth = reference('runtime-auth.md');

  // The default project grants Anonymous create on `user/register`, whose Save and
  // Login actions create the user and return the JWT; it grants no create on the
  // `user` resource, which carries no Login action.
  it('registers through the register form', () => {
    expect(runtimeAuth).toContain('### POST {projectUrl}/user/register/submission');
    expect(runtimeAuth).not.toContain('### POST {projectUrl}/user/submission');
  });

  // tokenHandler answers 440 with text that varies by cause.
  it('recognises an expired token by its 440 status, not its text', () => {
    expect(runtimeAuth).toMatch(/Key on the `440` status, not the text/);
    expect(runtimeAuth).not.toMatch(
      /responds with a plain-text body:\s*```\s*Session no longer valid/
    );
  });

  it('describes a locked login as 401', () => {
    for (const name of ['runtime-custom-users.md', 'project-auth.md']) {
      expect(reference(name), name).not.toMatch(/429/);
    }
  });
});

describe('runtime submissions', () => {
  it('names the dry-run parameter', () => {
    expect(reference('runtime-submissions.md')).toContain('?dryrun=1');
  });
});

describe('action conditions', () => {
  // action_create / action_update accept `conjunction` of `all` or `any` only.
  it('never sends an empty conjunction', () => {
    const offenders = readdirSync(join(skillDir, 'references')).filter((name) =>
      /"conjunction":\s*""/.test(reference(name))
    );

    expect(offenders).toEqual([]);
  });
});

describe('runtime references name the tools that cover their build-time endpoints', () => {
  it.each([
    ['runtime-custom-users.md', ['form_create', 'role_create', 'action_create']],
    ['runtime-access-control.md', ['form_create', 'action_create']],
  ])('%s', (name, tools) => {
    const preference = section(reference(name), '## MCP Tool Preference');

    for (const tool of tools) {
      expect(preference, tool).toContain(`\`${tool}\``);
    }
  });
});

describe('PUT keeps omitted fields', () => {
  // resourcejs PUT loads the record and sets only what was sent.
  it.each(['platform-tenants.md', 'platform-projects.md'])('%s', (name) => {
    const body = reference(name);

    expect(body).not.toMatch(/omitted fields are reset/i);
    expect(body).toMatch(/top-level fields left out keep their stored value/);
  });

  it('states the project PUT rules', () => {
    const put = section(
      reference('platform-projects.md'),
      '### PUT {projectUrl} _(project-endpoint, update project metadata)_'
    );

    expect(put).toContain('`settings.licenseKey`');
    expect(put).toContain('`billing`');
    expect(put).toContain('`template`');
    expect(put).toMatch(/PATCH .*405/);
  });
});

describe('import bodies', () => {
  // The importer reads `forms` and `resources` as objects keyed by machine name.
  function importBodies(body: string): Record<string, unknown>[] {
    return [...body.matchAll(/```json\n([\s\S]*?)```/g)]
      .map((match) => {
        try {
          return JSON.parse(match[1]) as unknown;
        } catch {
          return undefined;
        }
      })
      .flatMap((parsed) =>
        parsed && typeof parsed === 'object' && 'template' in parsed
          ? [(parsed as { template: Record<string, unknown> }).template]
          : []
      );
  }

  it.each(['platform-projects.md', 'platform-staging.md'])('%s uses objects', (name) => {
    const body = reference(name);
    const templates = importBodies(body);

    expect(body).not.toMatch(/"forms":\s*\[\]/);
    expect(body).not.toMatch(/"resources":\s*\[\]/);
    for (const template of templates) {
      for (const key of ['forms', 'resources']) {
        expect(Array.isArray(template[key]), key).toBe(false);
        expect(template[key], key).toBeTypeOf('object');
      }
    }
  });
});

describe('the router names every tool', () => {
  // server_status makes no Form.io request, so it covers no endpoint here.
  it('lists every registered tool except server_status', () => {
    const router = section(read('SKILL.md'), '## MCP Tool Preference');
    const missing = registeredTools()
      .filter((tool) => tool !== 'server_status')
      .filter((tool) => !router.includes(`\`${tool}\``));

    expect(registeredTools().length).toBeGreaterThan(20);
    expect(missing).toEqual([]);
  });
});

describe('the revision tools as they behave', () => {
  const revisions = reference('project-form-revisions.md');

  it('says a changed non-draft field is refused on a draft save', () => {
    expect(revisions).toMatch(/is refused with `INVALID_ARGUMENT`/);
    expect(revisions).not.toMatch(/Every other field, including the server-owned ones/);
  });

  it('says the draft cannot be reverted to', () => {
    expect(revisions).toMatch(/resolves to the draft is refused/);
  });

  it("says form_create's note is optional", () => {
    expect(revisions).toMatch(/`form_create` accepts an optional `note`/);
  });

  it('form-builder makes no schema-validation claim for form_create', () => {
    const save = readFileSync(
      join(repoRoot, 'plugins/formio-ai/skills/formio-form-builder/SAVE.md'),
      'utf8'
    );

    expect(save).not.toMatch(/validates against the `formio-schema` conventions/);
    expect(save).toMatch(/checks only the top-level shape/);
  });
});

// The SDK resolves an end user's /current against the project URL.
describe('runtime current-user endpoint', () => {
  it('runtime-auth.md roots /current at the project URL', () => {
    const body = reference('runtime-auth.md');
    expect(body).not.toMatch(/\{baseUrl\}\/current/);
    expect(body).toMatch(/### GET \{projectUrl\}\/current/);
  });
});

// Setup steps on a runtime page are build-time requests; the page says which token
// one sent by hand carries.
describe('hand-sent setup requests on runtime pages', () => {
  it.each(['runtime-custom-users.md', 'runtime-access-control.md'])('%s', (name) => {
    const auth = section(reference(name), '## Authentication');
    expect(auth).toMatch(/sent by hand[^.]*portal-login JWT/);
  });
});

describe('form_create shape check', () => {
  it('SAVE.md names every field the tool checks', () => {
    const save = readFileSync(
      join(repoRoot, 'plugins/formio-ai/skills/formio-form-builder/SAVE.md'),
      'utf8'
    );
    expect(save).toMatch(/`tags`/);
  });
});

// Tags are stored under the primary project, so every stage of a family shares them
// (apps/formio-server/src/middleware/tagHandler.js). A tag created with no
// `template` snapshots the project's current export and sets the project's `tag`;
// deploy accepts `type: 'tag'` as well as `type: 'template'` and runs the importer.
// The server answers no 409 for a protected stage.
describe('platform-staging.md versions and deploy', () => {
  const staging = reference('platform-staging.md');

  it('claims no 409', () => {
    expect(staging).not.toMatch(/409/);
  });

  it('documents family-wide tags, the snapshot, tag/current, and type: tag deploy', () => {
    expect(staging).toMatch(/shared (by|across) (every stage|the (whole )?project family)/);
    expect(staging).toMatch(/without a `template`[^.]*snapshot/);
    expect(staging).toMatch(/### GET \{baseUrl\}\/project\/:projectId\/tag\/current/);
    expect(staging).toMatch(/"type": "tag"/);
  });

  it('names the version tools', () => {
    const preference = section(staging, '## MCP Tool Preference');
    expect(preference).toMatch(/`project_tag_list`/);
    expect(preference).toMatch(/`project_tag_create`/);
    expect(preference).toMatch(/`project_export`[^.]*`tag`/);
  });
});
