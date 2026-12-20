// The entry-point harnesses hold their named cases (skill-evals spec: "Each
// entry point has its cases").

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { EVALS_ROOT, evalsFile, hasFile, readJson } from './helpers.js';

interface FunctionalEval {
  id: string | number;
  name: string;
  fixture?: string;
  requires?: string;
}

function evalsOf(harness: string): FunctionalEval[] {
  return hasFile(harness, 'evals.json')
    ? (readJson(evalsFile(harness)) as { evals: FunctionalEval[] }).evals
    : [];
}

const CASES: Record<
  string,
  { name: RegExp; describe: string; check?: (entry: FunctionalEval) => boolean }[]
> = {
  'formio-application': [
    { name: /greenfield/, describe: 'a greenfield build' },
    { name: /angular/, describe: 'an Angular-named build' },
    {
      name: /extend/,
      describe: 'an extend eval with a seeded workspace',
      check: (entry) => Boolean(entry.fixture),
    },
  ],
  'formio-form-builder': [
    { name: /contact/, describe: 'a contact form' },
    { name: /wizard/, describe: 'a wizard' },
    {
      name: /edit/,
      describe: 'an edit of a saved form',
      check: (entry) => entry.requires === 'live-project',
    },
  ],
  'formio-form': [
    { name: /conditional/, describe: 'an embed with conditional logic' },
    {
      name: /url/,
      describe: 'an embed by URL',
      check: (entry) => entry.requires === 'live-project',
    },
    {
      name: /react/,
      describe: 'a React workspace handed to formio-react',
      check: (entry) => Boolean(entry.fixture),
    },
  ],
};

describe.each(Object.entries(CASES))('%s harness', (harness, cases) => {
  const evals = evalsOf(harness);

  it('has at least three evals', () => {
    expect(evals.length).toBeGreaterThanOrEqual(3);
  });

  it.each(cases)('includes $describe', ({ name, check }) => {
    const matches = evals.filter((entry) => name.test(entry.name) && (check?.(entry) ?? true));
    expect(matches.map((entry) => entry.name)).not.toEqual([]);
  });

  it('grades every eval it holds', () => {
    const grader = hasFile(harness, 'grade.py')
      ? readFileSync(join(EVALS_ROOT, harness, 'grade.py'), 'utf8')
      : '';
    const missing = evals.filter(
      (entry) => !new RegExp(`^\\s*${entry.id}\\s*:\\s*grade_`, 'm').test(grader)
    );
    expect(missing.map((entry) => `${entry.id}-${entry.name}`)).toEqual([]);
  });
});
