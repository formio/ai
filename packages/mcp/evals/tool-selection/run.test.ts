import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { DEFAULT_MODELS, toAnthropicTool, userMessage } from './run.js';

const here = dirname(fileURLToPath(import.meta.url));

describe('the tool-selection runner', () => {
  it('refuses to start without ANTHROPIC_API_KEY, naming it', () => {
    const env = { ...process.env };
    delete env.ANTHROPIC_API_KEY;
    const result = spawnSync('npx', ['tsx', join(here, 'run.ts')], { env, encoding: 'utf8' });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('ANTHROPIC_API_KEY');
  }, 30_000);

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
});
