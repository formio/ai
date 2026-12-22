// Read-only mode and the deny-list: a restricted tool stays listed and refuses with
// TOOL_DISABLED before any resolution, login or request; everything else behaves as it
// does with neither control set.

import fs from 'fs';
import os from 'os';
import path from 'path';
import type { Tool } from '@modelcontextprotocol/sdk/types.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FormioConfig } from '../config.js';
import { ERROR_META_KEY } from '../mcp-responses.js';
import { registerAllTools } from '../tools/index.js';
import { connectTools } from './test-helpers.js';
import { LOCAL, PROJECT_SCOPED, UNCONFIGURED } from './tool-call-fixtures.js';

interface ToolResult {
  isError?: boolean;
  content: Array<{ type: string; text?: string }>;
  _meta?: Record<string, { code?: string; status?: number; body?: string } | undefined>;
}

// The tools the shared skill preflight names as writing to a deployment.
const PREFLIGHT_WRITES = [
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

const ALL_CALLS: Record<string, Record<string, unknown>> = {
  ...Object.fromEntries(
    Object.entries(PROJECT_SCOPED).map(([name, args]) => [name, { cwd: UNCONFIGURED, ...args }])
  ),
  ...Object.fromEntries(Object.entries(LOCAL).map(([name, { args }]) => [name, args])),
};

function connect(config: FormioConfig = {}) {
  return connectTools((server) => registerAllTools(server, config));
}

async function call(config: FormioConfig, name: string): Promise<ToolResult> {
  const client = await connect(config);
  return (await client.callTool({ name, arguments: ALL_CALLS[name] })) as ToolResult;
}

function text(result: ToolResult): string {
  return result.content.map((part) => part.text ?? '').join('\n');
}

function code(result: ToolResult): string | undefined {
  return result._meta?.[ERROR_META_KEY]?.code;
}

async function refusedTools(config: FormioConfig): Promise<string[]> {
  const client = await connect(config);
  const { tools } = await client.listTools();
  const refused: string[] = [];
  for (const { name } of tools) {
    const result = (await client.callTool({ name, arguments: ALL_CALLS[name] })) as ToolResult;
    if (code(result) === 'TOOL_DISABLED') refused.push(name);
  }
  return refused.sort();
}

function writesByAnnotation(tools: Tool[]): string[] {
  return tools
    .filter(
      ({ annotations }) =>
        annotations?.readOnlyHint === false && annotations?.openWorldHint === true
    )
    .map(({ name }) => name)
    .sort();
}

describe('tool restrictions', () => {
  const fetchStub = vi.fn(async () => {
    throw new Error('unexpected request');
  });

  beforeEach(() => {
    fetchStub.mockClear();
    vi.stubGlobal('fetch', fetchStub);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('has a call for every registered tool', async () => {
    const { tools } = await (await connect()).listTools();
    expect(tools.map(({ name }) => name).sort()).toEqual(Object.keys(ALL_CALLS).sort());
  });

  describe('read-only mode', () => {
    it('refuses exactly the tools annotated as writing to a deployment', async () => {
      const { tools } = await (await connect()).listTools();
      const refused = await refusedTools({ readOnly: true });

      expect(refused).toEqual(writesByAnnotation(tools));
      expect(refused).toEqual(PREFLIGHT_WRITES);
    });

    it('refuses form_create with a coded reason and no request or resolution', async () => {
      const result = await call({ readOnly: true }, 'form_create');

      expect(result.isError).toBe(true);
      expect(result._meta?.[ERROR_META_KEY]).toEqual({ code: 'TOOL_DISABLED' });
      expect(text(result).startsWith('[TOOL_DISABLED] ')).toBe(true);
      expect(text(result)).toContain('form_create');
      expect(text(result)).toContain('FORMIO_READ_ONLY');
      expect(text(result)).not.toContain('FORMIO_DISABLED_TOOLS');
      expect(fetchStub).not.toHaveBeenCalled();
    });

    it.each(['form_list', 'form_get', 'project_export', 'project_get', 'project_set'])(
      'leaves %s behaving as it does without it',
      async (name) => {
        const restricted = await call({ readOnly: true }, name);
        const open = await call({}, name);

        expect(code(restricted)).not.toBe('TOOL_DISABLED');
        expect(restricted).toEqual(open);
      }
    );

    it('leaves server_status answering', async () => {
      const result = await call({ readOnly: true }, 'server_status');
      expect(result.isError).toBeFalsy();
    });
  });

  describe('the deny-list', () => {
    it('refuses a named tool and nothing else', async () => {
      const refused = await refusedTools({ disabledTools: ['project_import'] });
      expect(refused).toEqual(['project_import']);

      const result = await call({ disabledTools: ['project_import'] }, 'project_import');
      expect(text(result)).toContain('project_import');
      expect(text(result)).toContain('FORMIO_DISABLED_TOOLS');
      expect(text(result)).not.toContain('FORMIO_READ_ONLY');

      const other = await call({ disabledTools: ['project_import'] }, 'action_create');
      expect(code(other)).toBe('NOT_CONFIGURED');
    });

    it('can refuse a read or a local tool', async () => {
      const refused = await refusedTools({ disabledTools: ['project_export', 'project_set'] });
      expect(refused).toEqual(['project_export', 'project_set']);
    });

    it('names both variables when both refuse a tool', async () => {
      const result = await call(
        { readOnly: true, disabledTools: ['action_delete'] },
        'action_delete'
      );

      expect(code(result)).toBe('TOOL_DISABLED');
      expect(text(result)).toContain('action_delete');
      expect(text(result)).toContain('FORMIO_READ_ONLY');
      expect(text(result)).toContain('FORMIO_DISABLED_TOOLS');
    });

    it('starts with an unknown name and warns once on stderr', async () => {
      const writes = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);

      const client = await connect({ disabledTools: ['form_creat', 'form_get'] });
      const { tools } = await client.listTools();

      expect(tools.length).toBeGreaterThan(0);
      const warnings = writes.mock.calls
        .map(([chunk]) => String(chunk))
        .filter((line) => line.includes('FORMIO_DISABLED_TOOLS'));
      expect(warnings).toHaveLength(1);
      expect(warnings[0]).toContain('form_creat');
      expect(warnings[0]).not.toContain('form_get');
    });

    it('warns nothing when every name matches a tool', async () => {
      const writes = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
      await connect({ disabledTools: ['form_get'] });
      expect(writes).not.toHaveBeenCalled();
    });
  });

  it('lists the same tools, descriptions and schemas with or without restrictions', async () => {
    const open = await (await connect()).listTools();
    const restricted = await (
      await connect({ readOnly: true, disabledTools: ['form_get', 'server_status'] })
    ).listTools();

    expect(restricted).toEqual(open);
  });

  it('refuses nothing with neither control set', async () => {
    expect(await refusedTools({})).toEqual([]);
    expect(await refusedTools({ readOnly: false, disabledTools: [] })).toEqual([]);
  });

  it('refuses before reading an unreadable project map', async () => {
    const dir = path.join(os.homedir(), '.formio');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'projects.json'), '{ not json', 'utf8');
    try {
      const result = await call({ disabledTools: ['project_get'] }, 'project_get');
      expect(code(result)).toBe('TOOL_DISABLED');
    } finally {
      fs.rmSync(path.join(dir, 'projects.json'));
    }
  });
});
