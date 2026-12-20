// The routing runner's pure parts (skill-routing-evals spec: "The runner hides
// the answers").

import { describe, expect, it } from 'vitest';
import {
  batches,
  parseRoutingAnswer,
  readRoutingResult,
  routingArgs,
  routingInstructions,
  routingRequest,
} from './runner/routing.js';

const EVALS = [
  {
    id: 'build-generic',
    prompt: 'Build me an app to track maintenance requests.',
    context: 'An empty project directory.',
    expected_skill: 'formio-application',
    must_not: ['formio-form-builder'],
  },
  {
    id: 'uag-deploy',
    prompt: 'Deploy the UAG.',
    expected_skill: 'formio-extensions',
    also_accept: ['formio-mcp-setup'],
    profiles: { 'core+uag': { expected_skill: 'formio-uag' } },
  },
];

const ANSWER_FIELDS = ['expected_skill', 'also_accept', 'must_not', 'profiles'];

describe('routingRequest', () => {
  it("carries each prompt's id, prompt and context and none of the answers", () => {
    const request = routingRequest(EVALS);
    expect(request).toEqual([
      {
        id: 'build-generic',
        prompt: 'Build me an app to track maintenance requests.',
        context: 'An empty project directory.',
      },
      { id: 'uag-deploy', prompt: 'Deploy the UAG.' },
    ]);
    const text = JSON.stringify(request);
    ANSWER_FIELDS.forEach((field) => expect(text).not.toContain(field));
    expect(text).not.toContain('formio-uag');
  });
});

describe('routingInstructions', () => {
  it('holds the snapshot and the routing rules, and no answer field', () => {
    const text = routingInstructions({
      profile: 'core',
      descriptions: { 'formio-application': 'Builds apps.' },
    });
    expect(text).toContain('"formio-application": "Builds apps."');
    expect(text).toMatch(/judge only from the descriptions/i);
    expect(text).toMatch(/\{id: skill\}|JSON object/);
    ANSWER_FIELDS.forEach((field) => expect(text).not.toContain(field));
  });

  it('says a skill with an empty description is listed by name only', () => {
    const text = routingInstructions({
      profile: 'core-pressure',
      descriptions: { 'formio-extensions': '' },
    });
    expect(text).toMatch(/empty description is listed by name only/i);
  });
});

describe('routingArgs', () => {
  const args = routingArgs({ message: 'route these', instructions: 'rules' });

  it('runs headless with no MCP servers, no plugin and no built-in tools', () => {
    expect(args).toContain('-p');
    expect(args).toContain('--strict-mcp-config');
    expect(args).not.toContain('--plugin-dir');
    expect(args).not.toContain('--mcp-config');
    expect(args[args.indexOf('--tools') + 1]).toBe('');
    expect(args[args.indexOf('--setting-sources') + 1]).toBe('project');
  });

  it('passes the model only when one is named', () => {
    expect(args).not.toContain('--model');
    const named = routingArgs({ message: 'm', instructions: 'i', model: 'claude-haiku-5-5' });
    expect(named[named.indexOf('--model') + 1]).toBe('claude-haiku-5-5');
  });
});

describe('parseRoutingAnswer', () => {
  it('reads the JSON object of {id: skill}, fenced or bare', () => {
    const fenced = '```json\n{"build-generic": "formio-application", "uag-deploy": "none"}\n```';
    expect(parseRoutingAnswer(fenced, ['build-generic', 'uag-deploy'])).toEqual({
      choices: { 'build-generic': 'formio-application', 'uag-deploy': 'none' },
      problems: [],
    });
  });

  it('reports an unparseable answer for every id instead of dropping it', () => {
    const parsed = parseRoutingAnswer('I would pick formio-application.', ['build-generic']);
    expect(parsed.choices).toEqual({});
    expect(parsed.problems).toEqual([expect.stringMatching(/build-generic.*no JSON object/)]);
  });

  it('reports an id the answer left out, and ignores ids it was not asked', () => {
    const parsed = parseRoutingAnswer('{"build-generic": "formio-application", "other": "x"}', [
      'build-generic',
      'uag-deploy',
    ]);
    expect(parsed.choices).toEqual({ 'build-generic': 'formio-application' });
    expect(parsed.problems).toEqual([expect.stringMatching(/uag-deploy.*no answer/)]);
  });
});

describe('batches', () => {
  it('splits in order', () => {
    expect(batches([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });
});

describe('readRoutingResult', () => {
  it('reads the answer text, the models that ran and the cost', () => {
    const stdout = JSON.stringify({
      result: '{"a": "none"}',
      modelUsage: { 'claude-fable-5-2': { inputTokens: 10 } },
      total_cost_usd: 0.02,
    });
    expect(readRoutingResult(stdout)).toEqual({
      text: '{"a": "none"}',
      models: ['claude-fable-5-2'],
      costUsd: 0.02,
    });
  });

  it('reads output that is not JSON as an empty answer', () => {
    expect(readRoutingResult('oops')).toEqual({ text: '', models: [], costUsd: 0 });
  });
});
