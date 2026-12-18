// Structural tests for `formio-angular`'s resources branch, the branch document
// at formio-angular/resources/RESOURCES.md.
//
// It used to be a nested skill with its own frontmatter. Clients disagree about a
// nested SKILL.md — Codex registers it as a skill of its own, Claude Code and the
// Skills CLI do not — so it is a branch document the parent and formio-application
// load by path (`skill-branch-documents` spec).

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const parentDir = join(repoRoot, 'plugins/formio-ai/skills/formio-angular');
const branchDir = join(parentDir, 'resources');
const branchMd = join(branchDir, 'RESOURCES.md');
const harness = join(repoRoot, 'packages/skill-tests/evals/formio-angular-resources');

describe('the resources branch layout', () => {
  it('is a branch document without frontmatter', () => {
    expect(existsSync(branchMd)).toBe(true);
    expect(readFileSync(branchMd, 'utf8').startsWith('---')).toBe(false);
  });

  it('keeps its reference material', () => {
    expect(existsSync(join(branchDir, 'references')), 'references/ is missing').toBe(true);
  });

  // The harness lives at packages/skill-tests/evals/formio-angular-resources/ instead: plugins/formio-ai/ is
  // copied into a consumer's project, and a grader has no meaning there.
  // Location and contents are asserted by shipped-surface/eval-harness-location.
  it('ships no eval harness inside the skill', () => {
    expect(existsSync(join(branchDir, 'evals'))).toBe(false);
  });

  it('describes the feature shapes and the two-phase cadence in its body', () => {
    const body = readFileSync(branchMd, 'utf8').toLowerCase();

    expect(body).toContain('join');
    expect(body).toContain('transitive');
    expect(body).toMatch(/parent\s*(→|->|-)\s*child|parent→child|hierarch/);
    expect(body).toMatch(/phase a/);
    expect(body).toMatch(/phase b/);
  });
});

describe('links to the resources branch', () => {
  const LIVE_DOCS = ['CLAUDE.md', 'README.md', 'plugins/formio-ai/README.md'];

  function markdownFilesUnder(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        return markdownFilesUnder(full);
      }
      return entry.isFile() && entry.name.endsWith('.md') ? [full] : [];
    });
  }

  it('no live skill file or top-level doc points at the former sub-skill path', () => {
    const files = [
      ...markdownFilesUnder(join(repoRoot, 'plugins/formio-ai/skills')),
      ...LIVE_DOCS.map((doc) => join(repoRoot, doc)),
    ];

    const offenders = files.filter((file) =>
      readFileSync(file, 'utf8').includes('formio-angular/formio-angular-resources')
    );

    expect(offenders.map((file) => file.replace(`${repoRoot}/`, ''))).toEqual([]);
  });

  it('no skill file points at a SKILL.md inside the branch', () => {
    const offenders = markdownFilesUnder(join(repoRoot, 'plugins/formio-ai/skills')).filter(
      (file) => /resources\/SKILL\.md/.test(readFileSync(file, 'utf8'))
    );

    expect(offenders.map((file) => file.replace(`${repoRoot}/`, ''))).toEqual([]);
  });

  it('the eval harness loads the branch document', () => {
    const readme = readFileSync(join(harness, 'README.md'), 'utf8');
    const gradePy = readFileSync(join(harness, 'grade.py'), 'utf8');
    const evalsJson = readFileSync(join(harness, 'evals.json'), 'utf8');

    expect(readme).toContain('formio-angular/resources/RESOURCES.md');
    for (const text of [readme, gradePy, evalsJson]) {
      expect(text).not.toContain('formio-angular/formio-angular-resources');
    }
  });

  it('the eval fixtures directory resolves from the harness', () => {
    const fixtures = join(harness, 'fixtures');

    expect(statSync(fixtures).isDirectory()).toBe(true);
    expect(readdirSync(fixtures).length).toBeGreaterThan(0);
  });
});
