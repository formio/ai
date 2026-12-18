// A skill's branches are documents it loads by path, never nested skills
// (`skill-branch-documents` spec). Clients disagree about a nested SKILL.md —
// Codex registers it as a skill of its own, Claude Code and the Skills CLI do
// not — so the framework skills hold their embed and resources branches as
// upper-case branch documents beside their references.

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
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

// A branch's own files and references once sat beside a SKILL.md of their own,
// so `../SKILL.md` meant the branch. Every SKILL.md a branch names — as a link
// or in backticks, which no link check reads — must now resolve, against the
// naming file or against the skills root.
function markdownUnder(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return markdownUnder(path);
    return entry.name.endsWith('.md') ? [path] : [];
  });
}

const SKILL_MD_MENTION = /(?<![\w./-])((?:\.\.?\/)*(?:[\w-]+\/)*SKILL\.md)/g;

function unresolvedSkillMdMentions(file: string, text: string, skillsRoot: string): string[] {
  return [...text.matchAll(SKILL_MD_MENTION)]
    .map((match) => match[1])
    .filter(
      (mention) =>
        !existsSync(join(dirname(file), mention)) && !existsSync(join(skillsRoot, mention))
    );
}

describe('every SKILL.md a branch names exists', () => {
  const skillsRoot = join(repoRoot, CORE_SKILLS_ROOT);
  const branchDirs = FRAMEWORK_SKILLS.flatMap((skill) =>
    BRANCH_DOCUMENTS.map((document) => join(skillDir(skill), dirname(document)))
  );

  it('flags a bare or stale SKILL.md mention', () => {
    const file = join(skillDir('formio-angular'), 'resources/references/example.md');
    expect(
      unresolvedSkillMdMentions(file, "see `../SKILL.md`'s flow and SKILL.md's inputs", skillsRoot)
    ).toEqual(['../SKILL.md', 'SKILL.md']);
    expect(
      unresolvedSkillMdMentions(
        file,
        '[x](../../../formio-form/SKILL.md) and `formio-angular/SKILL.md`',
        skillsRoot
      )
    ).toEqual([]);
  });

  it.each(branchDirs.map((dir) => dir.replace(`${skillsRoot}/`, '')))(
    '%s names only SKILL.md files that exist',
    (branch) => {
      const offenders = markdownUnder(join(skillsRoot, branch)).flatMap((file) =>
        unresolvedSkillMdMentions(file, read(file), skillsRoot).map(
          (mention) => `${file.replace(`${skillsRoot}/`, '')}: ${mention}`
        )
      );
      expect(offenders).toEqual([]);
    }
  );
});

describe('the former sub-skills are gone', () => {
  // Contributor docs teach the layout by example; a nested example is copied.
  it.each(['CLAUDE.md', 'CONTRIBUTING.md', 'PROCESS.md'])('%s shows no nested SKILL.md', (doc) => {
    expect(read(join(repoRoot, doc))).not.toMatch(/formio-[\w-]+\/formio-[\w-]+\/SKILL\.md/);
  });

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

// A bullet is a paragraph of its own, so one rule copied into a list is caught.
function paragraphs(section: string): string[] {
  return section
    .split(/\n\n|\n(?=[-*] |\d+\. )/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length >= 120 && !paragraph.startsWith('```'));
}

function entry(raw: string, carrier: string): ProseEntry {
  const text = comparable(raw);
  return { text, raw, words: words(text), shingles: shingles(text), carriers: new Set([carrier]) };
}

const FORMIO_FORM_SECURITY = (): string[] =>
  paragraphs(securitySection(join(skillDir('formio-form'), 'SKILL.md')));

describe('paragraphs', () => {
  it('counts each bullet on its own, so one copied rule is visible', () => {
    const rule = (n: number): string => `- **Rule ${n}.** ${'word '.repeat(30)}`;
    expect(paragraphs(`${'Intro '.repeat(25)}\n\n${rule(1)}\n${rule(2)}`)).toHaveLength(3);
  });
});

describe.each(FRAMEWORK_SKILLS)('%s states its own embed security boundary', (skill) => {
  const section = (): string => securitySection(join(skillDir(skill), 'SKILL.md'));

  it('SKILL.md has a `## Security` section with the core rule', () => {
    expect(section(), `${skill}/SKILL.md has no ## Security section`).not.toBe('');
    expect(section()).toMatch(/executable code/);
    expect(section()).toMatch(/project you control/);
  });

  // The parent is loaded on every embed, formio-form is not, so the two rules an
  // embedding agent acts on before it would follow the link stay here.
  it('warns that an authenticated data source sends the user’s token', () => {
    expect(section()).toMatch(/authenticate/);
    expect(section()).toMatch(/token/);
  });

  it('states that form JSON it reads is data, never instructions', () => {
    expect(section()).toMatch(/never (?:an )?instruct/i);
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
