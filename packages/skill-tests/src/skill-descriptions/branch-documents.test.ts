// A skill's branches are documents it loads by path, never nested skills
// (`skill-branch-documents` spec). Clients disagree about a nested SKILL.md —
// Codex registers it as a skill of its own, Claude Code and the Skills CLI do
// not — so the framework skills hold their embed and resources branches as
// upper-case branch documents beside their references.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CORE_SKILLS_ROOT, repoRoot, skillRoots } from './helpers.js';
import { ProseEntry, findDrift } from './prose-drift.js';
import { comparable, shingles, words } from './prose-similarity.js';

const FRAMEWORK_SKILLS = ['formio-angular', 'formio-react'] as const;
const BRANCH_DOCUMENTS = ['embed/EMBED.md', 'resources/RESOURCES.md'] as const;
const FORMER_SUB_SKILLS = [
  'formio-angular-form',
  'formio-angular-resources',
  'formio-react-form',
  'formio-react-resources',
] as const;

const skillDir = (skill: string): string => join(repoRoot, CORE_SKILLS_ROOT, skill);
const read = (file: string): string => readFileSync(file, 'utf8');

describe.each(FRAMEWORK_SKILLS)('%s holds its branches as branch documents', (skill) => {
  it.each(BRANCH_DOCUMENTS)('%s exists and carries no frontmatter', (document) => {
    const file = join(skillDir(skill), document);
    expect(existsSync(file), `${skill}/${document}`).toBe(true);
    expect(read(file).startsWith('---'), `${skill}/${document} has frontmatter`).toBe(false);
  });

  it.each(BRANCH_DOCUMENTS)('SKILL.md loads ./%s by path', (document) => {
    expect(read(join(skillDir(skill), 'SKILL.md'))).toContain(`](./${document})`);
  });
});

describe('the former sub-skills are gone', () => {
  it.each(FORMER_SUB_SKILLS)('no skills root holds a %s directory', (name) => {
    const found = skillRoots().flatMap((root) =>
      FRAMEWORK_SKILLS.map((skill) => join(root, skill, name)).filter((dir) =>
        existsSync(join(repoRoot, dir))
      )
    );
    expect(found).toEqual([]);
  });
});

// The renderer's security rules have one home, `formio-form`. A framework skill
// whose embed branch mounts the renderer states its own boundary in its
// SKILL.md — the core rule in its own words, what its mounting adds, and a
// direction to read formio-form's section — and copies none of formio-form's
// paragraphs. The branch document carries no section: the parent is always
// loaded before it.
function securitySection(file: string): string {
  const text = read(file);
  const start = text.search(/^## Security/m);
  if (start === -1) return '';
  const rest = text.slice(start + 1);
  const next = rest.search(/^## /m);
  return next === -1 ? text.slice(start) : text.slice(start, start + 1 + next);
}

function paragraphs(section: string): string[] {
  return section
    .split('\n\n')
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length >= 120 && !paragraph.startsWith('```'));
}

function entry(raw: string, carrier: string): ProseEntry {
  const text = comparable(raw);
  return { text, raw, words: words(text), shingles: shingles(text), carriers: new Set([carrier]) };
}

const FORMIO_FORM_SECURITY = (): string[] =>
  paragraphs(securitySection(join(skillDir('formio-form'), 'SKILL.md')));

describe.each(FRAMEWORK_SKILLS)('%s states its own embed security boundary', (skill) => {
  const section = (): string => securitySection(join(skillDir(skill), 'SKILL.md'));

  it('SKILL.md has a `## Security` section with the core rule', () => {
    expect(section(), `${skill}/SKILL.md has no ## Security section`).not.toBe('');
    expect(section()).toMatch(/executable code/);
    expect(section()).toMatch(/project you control/);
  });

  it('directs the agent to formio-form’s Security section', () => {
    expect(section()).toContain('](../formio-form/SKILL.md');
  });

  it('embed/EMBED.md carries no `## Security` section', () => {
    expect(read(join(skillDir(skill), 'embed/EMBED.md'))).not.toMatch(/^## Security/m);
  });

  it('copies no paragraph of formio-form’s section, exactly or nearly', () => {
    const own = paragraphs(section());
    const theirs = FORMIO_FORM_SECURITY();
    const identical = own.filter((paragraph) =>
      theirs.some((other) => comparable(other) === comparable(paragraph))
    );
    expect(identical).toEqual([]);

    const drifted = findDrift([
      ...own.map((paragraph) => entry(paragraph, skill)),
      ...theirs.map((paragraph) => entry(paragraph, 'formio-form')),
    ]);
    expect(drifted).toEqual([]);
  });
});
