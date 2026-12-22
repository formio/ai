import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MODELS,
  failedCase,
  lookupResult,
  mapWithConcurrency,
  toAnthropicTool,
  userMessage,
} from './run.js';

const here = dirname(fileURLToPath(import.meta.url));

describe('the tool-selection runner', () => {
  it('refuses to start without ANTHROPIC_API_KEY, naming it', () => {
    const env = { ...process.env };
    delete env.ANTHROPIC_API_KEY;
    const result = spawnSync('npx', ['tsx', join(here, 'run.ts')], { env, encoding: 'utf8' });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('ANTHROPIC_API_KEY');
  }, 30_000);

  // The script loads the file, not run.ts: the test above starts run.ts with no key, and
  // must never pick up a maintainer's real one and send paid requests.
  it('reads the repository root .env through the root script only', () => {
    const { scripts } = JSON.parse(
      readFileSync(join(here, '../../../../package.json'), 'utf8')
    ) as {
      scripts: Record<string, string>;
    };
    expect(scripts['eval:tools']).toContain('--env-file-if-exists=../../.env');
    expect(readFileSync(join(here, 'run.ts'), 'utf8')).not.toMatch(/loadEnvFile|dotenv/);
  });

  it('runs a capable model and a small one by default', () => {
    expect(DEFAULT_MODELS).toEqual(['claude-sonnet-5-5', 'claude-haiku-5-5']);
  });

  it('sends the case context, or the suite context, before the prompt', () => {
    const suite = { context: 'shared', cases: [] };
    expect(userMessage(suite, { id: 'a', prompt: 'p', expected: 'none' })).toBe('shared\n\np');
    expect(userMessage(suite, { id: 'a', prompt: 'p', context: 'own', expected: 'none' })).toBe(
      'own\n\np'
    );
  });

  it('passes each tool to the model with its own name, description and input schema', () => {
    const inputSchema = { type: 'object' as const, properties: { cwd: { type: 'string' } } };
    expect(toAnthropicTool({ name: 'form_get', description: 'd', inputSchema })).toEqual({
      name: 'form_get',
      description: 'd',
      input_schema: inputSchema,
    });
  });

  it('answers a read with what the case holds for it, and a preflight with the project', () => {
    const testCase = {
      id: 'a',
      prompt: 'p',
      expected: { tool: 'form_update' },
      reads: { form_get: { _id: 'f1' } },
    };
    expect(lookupResult({ name: 'form_get', testCase })).toBe('{"_id":"f1"}');
    expect(JSON.parse(lookupResult({ name: 'project_get', testCase }))).toMatchObject({
      status: 'ok',
    });
  });

  it('records a case whose request failed as a failure, rather than ending the run', () => {
    expect(failedCase({ id: 'form_get-1', error: new Error('overloaded') })).toEqual({
      id: 'form_get-1',
      pass: false,
      reason: 'the request failed: overloaded',
      calls: [],
      stopReason: null,
    });
  });

  it('maps every item in order with at most limit in flight', async () => {
    let running = 0;
    let most = 0;
    const results = await mapWithConcurrency({
      items: [1, 2, 3, 4, 5],
      limit: 2,
      run: async (item: number) => {
        running += 1;
        most = Math.max(most, running);
        await new Promise((settle) => setTimeout(settle, 5));
        running -= 1;
        return item * 10;
      },
    });

    expect(results).toEqual([10, 20, 30, 40, 50]);
    expect(most).toBe(2);
  });
});
