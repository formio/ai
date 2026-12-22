// Core skills name no extension skill (`skill-extensions` spec). An extension may
// not be installed, so a core skill that names its skill can send the agent to a
// skill that does not exist. Core skills hand an extension's subject to
// `formio-extensions`, the one core skill that knows which extensions are
// installed. The names checked are derived from plugins/formio-ai-*/, so a new extension is
// covered without editing this suite.

import { describe, expect, it } from 'vitest';
import { allSkillDocuments, extensionTopLevelSkills } from '../skill-descriptions/helpers.js';

const extensionSkillNames = extensionTopLevelSkills().map(({ name }) => name);

const coreDocs = allSkillDocuments().filter(
  (doc) =>
    doc.path.startsWith('plugins/formio-ai/skills/') &&
    !doc.path.startsWith('plugins/formio-ai/skills/formio-extensions/')
);

describe('core skills name no extension skill', () => {
  it('has extension skills and core documents to check', () => {
    expect(extensionSkillNames).toContain('formio-uag');
    expect(coreDocs.length).toBeGreaterThan(0);
  });

  it.each(extensionSkillNames)('no core document outside the catalog names %s', (name) => {
    const offenders = coreDocs.filter((doc) => doc.body.includes(name)).map((doc) => doc.path);
    expect(offenders).toEqual([]);
  });

  // An extension puts its own pieces into a first build (`formio-uag` edits the
  // planner's template itself), so the orchestrator and the planner know nothing of
  // any extension's subject. The orchestrator may name the catalog, generically, for
  // a part of a request no core skill owns; the planner calls no other skill.
  it('the orchestrator and planner name no extension subject or action', () => {
    const owners = coreDocs.filter((doc) =>
      /^plugins\/formio-ai\/skills\/(formio-application|formio-resource-planner)\//.test(doc.path)
    );
    // An empty list would pass the check below whatever the documents say.
    expect(owners.map((doc) => doc.path)).toEqual(
      expect.arrayContaining([
        'plugins/formio-ai/skills/formio-application/SKILL.md',
        'plugins/formio-ai/skills/formio-resource-planner/SKILL.md',
      ])
    );
    const offenders = owners
      .filter((doc) => /agentRunTask|\bUAG\b|Universal Agent Gateway/.test(doc.body))
      .map((doc) => doc.path);
    expect(offenders).toEqual([]);
  });

  it('the planner does not name the catalog', () => {
    const offenders = coreDocs
      .filter((doc) => doc.path.startsWith('plugins/formio-ai/skills/formio-resource-planner/'))
      .filter((doc) => doc.body.includes('formio-extensions'))
      .map((doc) => doc.path);
    expect(offenders).toEqual([]);
  });

  it('formio-actions and formio-form hand extension work to the catalog', () => {
    for (const owner of ['formio-actions', 'formio-form']) {
      const skill = allSkillDocuments().find(
        (doc) => doc.path === `plugins/formio-ai/skills/${owner}/SKILL.md`
      );
      expect(skill?.body, owner).toMatch(/\(see `formio-extensions`\)/);
    }
  });
});
