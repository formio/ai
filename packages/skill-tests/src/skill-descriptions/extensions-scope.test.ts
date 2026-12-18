// Extensions are held to every rule a core skill is (`skill-extensions` spec,
// "Library-wide validation covers every extension").
//
// The library-wide suites reach skills through the enumerators in helpers.ts, so
// covering extensions is a property of those enumerators: they span the core root
// and every `plugins/formio-ai-<name>/skills/` root. A suite that builds its own
// `plugins/formio-ai/skills` root instead silently skips every extension, which is what the
// last block here refuses. The routing surface and the combined listing budget
// stay core-only: an extension's description is not in a core install's listing.

import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  allSkillDocuments,
  allSkills,
  extensionSkills,
  repoRoot,
  skillRoots,
  topLevelSkills,
} from './helpers.js';

const UAG_SKILL_MD = 'plugins/formio-ai-uag/skills/formio-uag/SKILL.md';

describe('the extensions scope', () => {
  it('lists the core root first, then every extension skills root', () => {
    expect(skillRoots()[0]).toBe('plugins/formio-ai/skills');
    expect(skillRoots()).toContain('plugins/formio-ai-uag/skills');
  });

  it('enumerates extension skills', () => {
    expect(extensionSkills().map((skill) => skill.path)).toContain(UAG_SKILL_MD);
  });

  it('keeps extension skills out of the core routing surface', () => {
    expect(topLevelSkills()).not.toContain('formio-uag');
  });

  it('feeds extension skills and documents to the library-wide enumerators', () => {
    expect(allSkills().map((skill) => skill.path)).toContain(UAG_SKILL_MD);
    expect(allSkillDocuments().map((doc) => doc.path)).toContain(
      'plugins/formio-ai-uag/skills/formio-uag/references/tasks.md'
    );
  });
});

// A suite may read a named core file through a root of its own, but enumerating
// skills from one skips every extension. Every suite here must enumerate through
// the shared helpers instead.
const SUITES_DIR = join(repoRoot, 'packages/skill-tests/src/skill-descriptions');
const SUITES = readdirSync(SUITES_DIR).filter((name) => name.endsWith('.test.ts'));

const WALKS_A_PRIVATE_ROOT =
  /\b(?:walk|collect|readdirSync|everySkillMd|markdownFilesUnder|skillMdPathsUnder|markdownFiles)\(\s*(?:skillsRoot|pluginDir)\b/;

describe('library-wide suites cover extensions', () => {
  it.each(SUITES)('%s enumerates no skills root of its own', (suite) => {
    const source = readFileSync(join(SUITES_DIR, suite), 'utf8');
    expect(source, `${suite} walks plugins/formio-ai/skills directly`).not.toMatch(
      WALKS_A_PRIVATE_ROOT
    );
  });

  it('the MCP server tool-reference scan reads every skills root', () => {
    const source = readFileSync(
      join(repoRoot, 'packages/mcp-server/src/__tests__/skill-tool-references.test.ts'),
      'utf8'
    );
    expect(source).toMatch(/join\(repoRoot, 'plugins'\)/);
    expect(source).toContain("startsWith('formio-ai-')");
  });
});
