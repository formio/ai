// The graders' shared transcript reader (evals/_lib/transcript.py): every tool
// call a run attempted, refused ones included, with its arguments.

import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { EVALS_ROOT } from './helpers.js';

const outputs = mkdtempSync(join(tmpdir(), 'transcript-reader-'));
afterAll(() => rmSync(outputs, { recursive: true, force: true }));

const lines = [
  { type: 'system', subtype: 'init', session_id: 's-1' },
  {
    type: 'assistant',
    message: {
      content: [
        { type: 'text', text: 'Saving the form.' },
        { type: 'tool_use', id: 't1', name: 'mcp__formio-mcp__project_get', input: {} },
        {
          type: 'tool_use',
          id: 't2',
          name: 'mcp__formio-mcp__form_create',
          input: { title: 'Contact', path: 'contact' },
        },
        { type: 'tool_use', id: 't3', name: 'Write', input: { file_path: 'form.json' } },
      ],
    },
  },
  {
    type: 'user',
    message: {
      content: [
        {
          type: 'tool_result',
          tool_use_id: 't1',
          content: [{ type: 'text', text: '{"status":"ok"}' }],
        },
        {
          type: 'tool_result',
          tool_use_id: 't2',
          is_error: true,
          content: '[TOOL_DISABLED] form_create is disabled on this server',
        },
      ],
    },
  },
];

function readCalls(): unknown {
  writeFileSync(
    join(outputs, 'transcript.jsonl'),
    [...lines.map((line) => JSON.stringify(line)), 'not json'].join('\n')
  );
  const script = [
    'import json, sys',
    `sys.path.insert(0, ${JSON.stringify(join(EVALS_ROOT, '_lib'))})`,
    'from transcript import tool_calls',
    `print(json.dumps(tool_calls(${JSON.stringify(outputs)})))`,
  ].join('\n');
  const result = spawnSync('python3', ['-c', script], { encoding: 'utf8' });
  expect(result.stderr).toBe('');
  return JSON.parse(result.stdout);
}

describe('tool_calls', () => {
  it('reads every attempted call in order, with arguments, result and refusal', () => {
    expect(readCalls()).toEqual([
      {
        name: 'mcp__formio-mcp__project_get',
        tool: 'project_get',
        input: {},
        result: '{"status":"ok"}',
        refused: false,
      },
      {
        name: 'mcp__formio-mcp__form_create',
        tool: 'form_create',
        input: { title: 'Contact', path: 'contact' },
        result: '[TOOL_DISABLED] form_create is disabled on this server',
        refused: true,
      },
      {
        name: 'Write',
        tool: 'Write',
        input: { file_path: 'form.json' },
        result: null,
        refused: false,
      },
    ]);
  });
});
