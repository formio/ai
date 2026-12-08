// The routing eval measures which skill a request reaches. It reads every
// registered skill's description at run time, so a description edit is measured
// against the text that ships — never against a copy kept in the harness.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { allSkills, extensionTopLevelSkills, topLevelSkills } from './helpers.js';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const harness = join(repoRoot, 'packages/skill-tests/evals/skill-routing');

interface Expectation {
  expected_skill: string;
  also_accept?: string[];
  must_not?: string[];
}

// A prompt's top-level expectation holds in every install profile unless
// `profiles` overrides it for one.
interface RoutingEval extends Expectation {
  id: string;
  prompt: string;
  profiles?: Record<string, Expectation>;
}

const expectations = (entry: RoutingEval): Expectation[] => [
  entry,
  ...Object.values(entry.profiles ?? {}),
];

// Every top-level skill a profile can list: the core library's and each extension's.
const registered = (): string[] => [
  ...topLevelSkills(),
  ...extensionTopLevelSkills().map((skill) => skill.name),
];

const evals = (): RoutingEval[] =>
  (JSON.parse(readFileSync(join(harness, 'evals.json'), 'utf8')) as { evals: RoutingEval[] }).evals;

describe('skill-routing eval harness', () => {
  it.each(['evals.json', 'grade.py', 'README.md'])('has %s', (name) => {
    expect(existsSync(join(harness, name))).toBe(true);
  });

  it('names a registered skill, or none, for every prompt', () => {
    const known = new Set([...registered(), 'none']);
    const unknown = evals()
      .flatMap(expectations)
      .flatMap((expectation) =>
        [
          expectation.expected_skill,
          ...(expectation.also_accept ?? []),
          ...(expectation.must_not ?? []),
        ].filter((name) => !known.has(name))
      );
    expect(unknown).toEqual([]);
  });

  it('gives every prompt a unique id', () => {
    const ids = evals().map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('expects every registered skill at least once', () => {
    const expected = new Set(
      evals()
        .flatMap(expectations)
        .map((expectation) => expectation.expected_skill)
    );
    expect(registered().filter((name) => !expected.has(name))).toEqual([]);
  });

  it.each(['grade.py', 'README.md'])('%s carries no copy of a description', (name) => {
    const text = readFileSync(join(harness, name), 'utf8');
    const copied = allSkills()
      .filter((skill) => text.includes(skill.description.slice(0, 80)))
      .map((skill) => skill.path);
    expect(copied).toEqual([]);
  });
});

// Install profiles (`skill-routing-evals` spec): `core` lists the core library's
// top-level skills; `core+<name>` adds one extension's.
describe('skill-routing install profiles', () => {
  const snapshot = (profile: string): Record<string, string> => {
    const iteration = `profile-test-${process.pid}`;
    const out = mkdtempSync(join(tmpdir(), 'routing-'));
    execFileSync('python3', [join(harness, 'grade.py'), 'descriptions', '--profile', profile], {
      env: { ...process.env, ITERATION: iteration, ROUTING_OUT: out },
    });
    return JSON.parse(readFileSync(join(out, iteration, profile, 'descriptions.json'), 'utf8'));
  };

  it('core lists the core library and no extension skill', () => {
    const skills = Object.keys(snapshot('core'));
    expect(skills.sort()).toEqual([...topLevelSkills()].sort());
  });

  it('core+uag adds the UAG extension skill', () => {
    const skills = Object.keys(snapshot('core+uag'));
    expect(skills.sort()).toEqual([...topLevelSkills(), 'formio-uag'].sort());
  });

  it('expects the catalog under core and the extension skill under its profile', () => {
    const extensionNames = new Set(extensionTopLevelSkills().map((skill) => skill.name));
    const extensionPrompts = evals().filter((entry) =>
      expectations(entry).some((expectation) => extensionNames.has(expectation.expected_skill))
    );
    expect(extensionPrompts.length).toBeGreaterThan(0);
    for (const entry of extensionPrompts) {
      expect(entry.expected_skill, entry.id).toBe('formio-extensions');
      const uag = entry.profiles?.['core+uag'];
      expect(uag?.expected_skill, entry.id).toBe('formio-uag');
      expect(uag?.also_accept, entry.id).toContain('formio-extensions');
    }
  });
});
