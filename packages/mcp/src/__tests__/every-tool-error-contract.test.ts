// Every registered tool reports a failure the same way: `[CODE] message` in the text,
// with CODE one of the shared codes, and the code under `_meta['io.form/error']`. One
// error path is driven per tool, against the full registry, so a tool added later
// without a case fails here rather than shipping a failure that carries no code.

import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ERROR_META_KEY } from '../mcp-responses.js';
import { TOOL_ERROR_CODES } from '../tool-errors.js';
import { registerAllTools } from '../tools/index.js';
import { connectTools } from './test-helpers.js';
import { LOCAL, PROJECT_SCOPED, UNCONFIGURED } from './tool-call-fixtures.js';

interface ToolResult {
  isError?: boolean;
  content: Array<{ type: string; text?: string }>;
  _meta?: Record<string, { code?: string } | undefined>;
}

// Tools that cannot fail on any input, each with the reason. Empty today.
const CANNOT_ERROR: Record<string, string> = {};

function breakProjectMap(): void {
  const dir = path.join(os.homedir(), '.formio');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'projects.json'), '{ not json', 'utf8');
}

async function callTool(name: string, args: Record<string, unknown>): Promise<ToolResult> {
  const client = await connectTools((server) => registerAllTools(server, {}));
  return (await client.callTool({ name, arguments: args })) as ToolResult;
}

function expectCodedError(result: ToolResult): void {
  const text = result.content.map((part) => part.text ?? '').join('\n');
  const code = result._meta?.[ERROR_META_KEY]?.code;
  expect(result.isError).toBe(true);
  expect(TOOL_ERROR_CODES).toContain(code);
  expect(text.startsWith(`[${code}] `), text).toBe(true);
}

describe('every tool reports a failure with a code', () => {
  beforeEach(() => {
    // No case here reaches Form.io; a request would mean the error path was missed.
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('unexpected request');
      })
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('has a case, or a stated reason, for every registered tool', async () => {
    const client = await connectTools((server) => registerAllTools(server, {}));
    const { tools } = await client.listTools();
    const covered = [
      ...Object.keys(PROJECT_SCOPED),
      ...Object.keys(LOCAL),
      ...Object.keys(CANNOT_ERROR),
    ];
    expect(tools.map((tool) => tool.name).sort()).toEqual(covered.sort());
  });

  it.each(Object.entries(PROJECT_SCOPED))('%s', async (name, args) => {
    const result = await callTool(name, { cwd: UNCONFIGURED, ...args });

    expectCodedError(result);
    expect(result._meta?.[ERROR_META_KEY]?.code).toBe('NOT_CONFIGURED');
  });

  it.each(Object.entries(LOCAL))('%s', async (name, { args, unreadableMap }) => {
    if (unreadableMap) {
      breakProjectMap();
    }

    expectCodedError(await callTool(name, args));
  });
});
