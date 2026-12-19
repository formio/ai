// server_status reports the active tool restrictions, so an agent can explain a
// refusal before it happens.

import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FormioConfig } from '../config.js';
import { registerAllTools } from '../tools/index.js';
import { connectTools } from './test-helpers.js';

const WRITES = [
  'action_create',
  'action_delete',
  'action_update',
  'form_create',
  'form_publish',
  'form_revert',
  'form_update',
  'project_import',
  'project_tag_create',
  'role_create',
  'role_update',
];

interface StatusResult {
  isError?: boolean;
  content: Array<{ text?: string }>;
  structuredContent?: { restrictions?: unknown };
}

async function status(config: FormioConfig): Promise<StatusResult> {
  const client = await connectTools((server) => registerAllTools(server, config));
  return (await client.callTool({
    name: 'server_status',
    arguments: { cwd: '/workspace/status-restrictions' },
  })) as StatusResult;
}

function text(result: StatusResult): string {
  return result.content.map((part) => part.text ?? '').join('\n');
}

describe('server_status restrictions', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('reports read-only mode, every refused tool and every unknown name', async () => {
    vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    const result = await status({
      readOnly: true,
      disabledTools: ['project_export', 'form_creat'],
    });

    expect(result.isError).toBeFalsy();
    expect(result.structuredContent?.restrictions).toEqual({
      readOnly: true,
      disabledTools: [...WRITES, 'project_export'].sort(),
      unknownTools: ['form_creat'],
    });
  });

  it('says so in its text when a restriction is active', async () => {
    vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    const body = text(await status({ readOnly: true, disabledTools: ['form_creat'] }));

    expect(body).toContain('FORMIO_READ_ONLY');
    expect(body).toContain('form_create');
    expect(body).toContain('form_creat');
  });

  it('reports no restrictions, and adds no text, with neither control set', async () => {
    const result = await status({});

    expect(result.structuredContent?.restrictions).toEqual({
      readOnly: false,
      disabledTools: [],
      unknownTools: [],
    });
    expect(text(result)).not.toMatch(/FORMIO_READ_ONLY|FORMIO_DISABLED_TOOLS/);
  });

  it('declares restrictions in its output schema', async () => {
    const client = await connectTools((server) => registerAllTools(server, {}));
    const { tools } = await client.listTools();
    const schema = tools.find(({ name }) => name === 'server_status')?.outputSchema as {
      properties?: Record<string, unknown>;
      required?: string[];
    };

    expect(schema.properties?.restrictions).toBeDefined();
    expect(schema.required).toContain('restrictions');
  });
});
