// Every top-level skill has trigger and boundary prompts in the routing eval,
// in every install profile that lists it (skill-routing-evals spec).
//
// Whether a skill fires depends on every other description in the same listing,
// so the trigger suite is the one routing eval rather than a file per skill. A
// prompt reaches a skill in a profile when the skill is its expected skill
// there or one it also accepts: under core+uag a UAG request expects
// formio-uag and accepts the catalog that hands it on. core-pressure is a
// listing condition graded on a few prompts, not an install profile, so the
// floor does not apply to it.

import { describe, expect, it } from 'vitest';
import {
  EXTENSION_DIRECTORY_PREFIX,
  extensionDirectories,
  extensionTopLevelSkills,
  topLevelSkills,
} from '../skill-descriptions/helpers.js';
import { ROUTING_HARNESS, evalsFile, readJson } from './helpers.js';

const MIN_TRIGGER_PROMPTS = 3;
const MIN_BOUNDARY_PROMPTS = 2;

interface Expectation {
  expected_skill: string;
  also_accept?: string[];
  must_not?: string[];
}

interface RoutingEval extends Expectation {
  id: string;
  profiles?: Record<string, Expectation>;
}

function installProfiles(): Record<string, string[]> {
  const core = topLevelSkills();
  const extensions = Object.fromEntries(
    extensionDirectories().map((dir) => {
      const root = `plugins/${dir}/skills`;
      const own = extensionTopLevelSkills()
        .filter((skill) => skill.root === root)
        .map((skill) => skill.name);
      return [`core+${dir.slice(EXTENSION_DIRECTORY_PREFIX.length)}`, [...core, ...own]];
    })
  );
  return { core, ...extensions };
}

function expectationIn(entry: RoutingEval, profile: string): Expectation {
  return entry.profiles?.[profile] ?? entry;
}

function shortfalls(profile: string, skills: string[], evals: RoutingEval[]): string[] {
  const expectations = evals.map((entry) => expectationIn(entry, profile));
  return skills.flatMap((skill) => {
    const triggers = expectations.filter(
      (expectation) =>
        expectation.expected_skill === skill || (expectation.also_accept ?? []).includes(skill)
    ).length;
    const boundaries = expectations.filter((expectation) =>
      (expectation.must_not ?? []).includes(skill)
    ).length;
    return triggers >= MIN_TRIGGER_PROMPTS && boundaries >= MIN_BOUNDARY_PROMPTS
      ? []
      : [`${skill}: ${triggers} trigger, ${boundaries} must_not`];
  });
}

describe('every skill has trigger and boundary prompts', () => {
  const { evals } = readJson(evalsFile(ROUTING_HARNESS)) as { evals: RoutingEval[] };

  it.each(Object.entries(installProfiles()))(
    'profile %s: each listed skill is reached by three prompts and excluded by two',
    (profile, skills) => {
      expect(shortfalls(profile, skills, evals)).toEqual([]);
    }
  );

  it('fails a skill that has no routing prompts', () => {
    expect(shortfalls('core', ['formio-not-a-skill'], evals)).toEqual([
      'formio-not-a-skill: 0 trigger, 0 must_not',
    ]);
  });
});
