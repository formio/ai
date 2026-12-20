// Every evals.json follows one schema, every harness is complete, and no CI
// workflow runs a model (skill-evals spec).

import { Ajv } from 'ajv';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot } from '../skill-descriptions/helpers.js';
import { EVALS_ROOT, SCHEMA_PATH, evalsFile, harnessNames, hasFile, readJson } from './helpers.js';

interface EvalEntry {
  id: string | number;
  fixture?: string;
}

const REQUIRED_HARNESSES = [
  'formio-resource-planner',
  'formio-angular-resources',
  'formio-react-resources',
  'formio-application',
  'formio-form-builder',
  'formio-form',
  'skill-routing',
];

describe('every evals.json follows one schema', () => {
  const harnesses = harnessNames().filter((harness) => hasFile(harness, 'evals.json'));

  it('has a schema file', () => {
    expect(existsSync(SCHEMA_PATH), SCHEMA_PATH).toBe(true);
  });

  it.each(harnesses)('%s/evals.json validates against evals.schema.json', (harness) => {
    const ajv = new Ajv({ allErrors: true });
    const validate = ajv.compile(readJson(SCHEMA_PATH) as object);
    const valid = validate(readJson(evalsFile(harness)));
    expect(valid, ajv.errorsText(validate.errors, { separator: '\n' })).toBe(true);
  });

  it.each(harnesses)('%s/evals.json has unique ids', (harness) => {
    const { evals } = readJson(evalsFile(harness)) as { evals: EvalEntry[] };
    const ids = evals.map((entry) => String(entry.id));
    const repeated = ids.filter((id, index) => ids.indexOf(id) !== index);
    expect(repeated).toEqual([]);
  });

  it.each(harnesses)('%s: every named fixture exists under fixtures/', (harness) => {
    const { evals } = readJson(evalsFile(harness)) as { evals: EvalEntry[] };
    const missing = evals
      .filter((entry) => entry.fixture !== undefined)
      .map((entry) => `fixtures/${entry.fixture}`)
      .filter((fixture) => !existsSync(join(EVALS_ROOT, harness, fixture)));
    expect(missing).toEqual([]);
  });
});

describe('each harness is complete', () => {
  it('includes the existing harnesses and the three entry points', () => {
    expect(harnessNames()).toEqual(expect.arrayContaining(REQUIRED_HARNESSES));
  });

  it.each(harnessNames())('%s holds evals.json, grade.py and README.md', (harness) => {
    const missing = ['evals.json', 'grade.py', 'README.md'].filter(
      (file) => !hasFile(harness, file)
    );
    expect(missing).toEqual([]);
  });
});

describe('CI checks evals without running a model', () => {
  const workflows = join(repoRoot, '.github/workflows');
  const files = readdirSync(workflows).filter((file) => statSync(join(workflows, file)).isFile());

  it.each(files)('%s names neither eval:skills nor eval:routing', (file) => {
    const text = readFileSync(join(workflows, file), 'utf8');
    expect(text).not.toMatch(/eval:(skills|routing)/);
  });
});
