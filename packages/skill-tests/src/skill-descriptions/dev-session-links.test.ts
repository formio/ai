// This repository's own Claude Code sessions load the skill library through the
// tracked `.claude/skills/<name>` symlinks. A skill without one is invisible to a
// session opened here, so a change to it is never exercised by the people editing
// it — `formio-mcp-setup` went without a link from the day it was added, and no
// per-skill test noticed. Every top-level skill, core or extension, gets a link,
// relative so it resolves in any checkout, and no link outlives its skill.

import { existsSync, lstatSync, readdirSync, readlinkSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CORE_SKILLS_ROOT, extensionTopLevelSkills, repoRoot, topLevelSkills } from './helpers.js';

const linksDir = join(repoRoot, '.claude/skills');

const librarySkills = (): { name: string; root: string }[] => [
  ...topLevelSkills().map((name) => ({ name, root: CORE_SKILLS_ROOT })),
  ...extensionTopLevelSkills(),
];

describe('.claude/skills links', () => {
  it.each(librarySkills().map(({ name, root }) => [name, root] as const))(
    '%s is linked relatively to %s',
    (name, root) => {
      const link = join(linksDir, name);
      expect(existsSync(link), `.claude/skills/${name} is missing`).toBe(true);
      expect(lstatSync(link).isSymbolicLink()).toBe(true);
      expect(readlinkSync(link)).toBe(`../../${root}/${name}`);
      expect(existsSync(join(link, 'SKILL.md'))).toBe(true);
    }
  );

  it('links no formio skill that the library does not have', () => {
    const known = new Set(librarySkills().map(({ name }) => name));
    const stale = readdirSync(linksDir)
      .filter((name) => name.startsWith('formio-'))
      .filter((name) => !known.has(name));
    expect(stale).toEqual([]);
  });
});
