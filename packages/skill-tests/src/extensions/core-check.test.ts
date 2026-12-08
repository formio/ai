// Every extension skill checks for the core library before anything else it needs
// from it, in one canonical paragraph (see core-check.ts).

import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { extensionTopLevelSkills, repoRoot } from '../skill-descriptions/helpers.js';
import { CORE_CHECK_HEADING, CORE_CHECK_PARAGRAPH } from './core-check.js';

const extensionSkillMds = extensionTopLevelSkills().map(({ name, root }) => ({
  name,
  body: readFileSync(join(repoRoot, root, name, 'SKILL.md'), 'utf8'),
}));

describe('the extension core check', () => {
  it('has extension skills to check', () => {
    expect(extensionSkillMds.length).toBeGreaterThan(0);
  });

  it('names the setup skill and both core install routes', () => {
    expect(CORE_CHECK_PARAGRAPH).toContain('`formio-mcp-setup`');
    expect(CORE_CHECK_PARAGRAPH).toContain('`npx skills add formio/ai`');
    expect(CORE_CHECK_PARAGRAPH).toContain('`formio-ai` plugin');
  });

  it.each(extensionSkillMds)('$name carries the canonical paragraph verbatim', ({ body }) => {
    expect(body).toContain(`${CORE_CHECK_HEADING}\n\n${CORE_CHECK_PARAGRAPH}\n`);
  });

  it.each(extensionSkillMds)('$name runs it before the shared preflight', ({ body }) => {
    const check = body.indexOf(CORE_CHECK_HEADING);
    const preflight = body.indexOf('## Preflight');
    expect(check).toBeGreaterThan(-1);
    expect(preflight).toBeGreaterThan(check);
    const between = body.slice(check, preflight).split('\n\n').filter(Boolean);
    expect(between, 'nothing but the check sits between it and the preflight').toHaveLength(2);
  });
});
