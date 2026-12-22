// The tool-selection suite's shape and coverage, checked in CI without a model: the
// cases validate, name only tools that exist and arguments those tools take, and cover
// every registered tool. Running the cases against models is `pnpm eval:tools`.

import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Tool } from '@modelcontextprotocol/sdk/types.js';
import { Ajv } from 'ajv';
import { describe, expect, it } from 'vitest';
import { connectTools } from '../../src/__tests__/test-helpers.js';
import { registerAllTools } from '../../src/tools/index.js';
import { expectedTool, type ToolSelectionSuite } from './grade.js';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../../../..');

function readJson(name: string): unknown {
  return JSON.parse(readFileSync(join(here, name), 'utf8'));
}

const suite = readJson('cases.json') as ToolSelectionSuite;

async function registeredTools(): Promise<Tool[]> {
  const client = await connectTools((server) => registerAllTools(server, {}));
  return (await client.listTools()).tools;
}

describe('the tool-selection cases', () => {
  it('validate against cases.schema.json', () => {
    const validate = new Ajv({ allErrors: true }).compile(readJson('cases.schema.json') as object);
    const valid = validate(suite);
    expect(validate.errors ?? [], JSON.stringify(validate.errors)).toEqual([]);
    expect(valid).toBe(true);
  });

  it('have unique ids', () => {
    const ids = suite.cases.map(({ id }) => id);
    expect(ids.filter((id, index) => ids.indexOf(id) !== index)).toEqual([]);
  });

  it('name only registered tools, and only arguments those tools take', async () => {
    const tools = await registeredTools();
    const byName = new Map(tools.map((tool) => [tool.name, tool]));
    const problems = suite.cases.flatMap(({ id, expected, must_not = [] }) => {
      const named = [expectedTool(expected), ...must_not].filter(
        (name): name is string => name !== undefined
      );
      const unknown = named
        .filter((name) => !byName.has(name))
        .map((name) => `${id}: no tool ${name}`);
      const tool = expected === 'none' ? undefined : byName.get(expected.tool);
      const properties = Object.keys(tool?.inputSchema.properties ?? {});
      const badArguments =
        expected === 'none'
          ? []
          : Object.keys(expected.arguments ?? {})
              .filter((key) => !properties.includes(key))
              .map((key) => `${id}: ${expected.tool} takes no ${key}`);
      const contradiction =
        expected !== 'none' && must_not.includes(expected.tool)
          ? [`${id}: ${expected.tool} is both expected and forbidden`]
          : [];
      return [...unknown, ...badArguments, ...contradiction];
    });
    expect(problems).toEqual([]);
  });

  it('allow a read first only with a read-only tool the case neither expects nor forbids', async () => {
    const readOnly = (await registeredTools())
      .filter(({ annotations }) => annotations?.readOnlyHint === true)
      .map(({ name }) => name);
    const problems = suite.cases.flatMap(({ id, expected, must_not = [], reads = {} }) =>
      Object.keys(reads)
        .filter(
          (name) =>
            !readOnly.includes(name) || name === expectedTool(expected) || must_not.includes(name)
        )
        .map((name) => `${id}: ${name}`)
    );
    expect(problems).toEqual([]);
  });

  it('cover importing a template from a file as well as inline', () => {
    const paths = suite.cases.flatMap(({ expected }) =>
      expected !== 'none' && expected.tool === 'project_import'
        ? [expected.arguments?.templatePath]
        : []
    );
    expect(paths.some((path) => typeof path === 'string')).toBe(true);
    expect(paths).toContain(undefined);
  });

  it('expect every registered tool at least twice, and no tool at least once', async () => {
    const counts = new Map<string, number>();
    for (const { expected } of suite.cases) {
      const name = expectedTool(expected) ?? 'none';
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    const thin = (await registeredTools())
      .map(({ name }) => name)
      .filter((name) => (counts.get(name) ?? 0) < 2)
      .map((name) => `${name}: ${counts.get(name) ?? 0}`);

    expect(thin).toEqual([]);
    expect(counts.get('none') ?? 0).toBeGreaterThanOrEqual(1);
  });
});

describe('CI runs no model', () => {
  it('names neither the runner nor a model key in any workflow', () => {
    const workflows = join(repoRoot, '.github/workflows');
    const offending = readdirSync(workflows)
      .filter((name) => /\.ya?ml$/.test(name))
      .filter((name) =>
        /eval:tools|ANTHROPIC_API_KEY/.test(readFileSync(join(workflows, name), 'utf8'))
      );
    expect(offending).toEqual([]);
  });
});
