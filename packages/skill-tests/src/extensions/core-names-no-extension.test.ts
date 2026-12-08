// Core skills name no extension skill (`skill-extensions` spec). An extension may
// not be installed, so a core skill that names its skill can send the agent to a
// skill that does not exist. Core skills hand an extension's subject to
// `formio-extensions`, the one core skill that knows which extensions are
// installed. The names checked are derived from extensions/, so a new extension is
// covered without editing this suite.

import { describe, expect, it } from 'vitest';
import { allSkillDocuments, extensionTopLevelSkills } from '../skill-descriptions/helpers.js';

const extensionSkillNames = extensionTopLevelSkills().map(({ name }) => name);

const coreDocs = allSkillDocuments().filter(
  (doc) =>
    doc.path.startsWith('plugin/skills/') &&
    !doc.path.startsWith('plugin/skills/formio-extensions/')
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

  it('the orchestrator and planner name neither an extension nor its actions', () => {
    const owners = coreDocs.filter((doc) =>
      /^plugin\/skills\/(formio-application|formio-resource-planner)\//.test(doc.path)
    );
    const offenders = owners
      .filter((doc) => /agentRunTask|formio-extensions/.test(doc.body))
      .map((doc) => doc.path);
    expect(offenders).toEqual([]);
  });

  it('formio-actions and formio-form hand extension work to the catalog', () => {
    for (const owner of ['formio-actions', 'formio-form']) {
      const skill = allSkillDocuments().find(
        (doc) => doc.path === `plugin/skills/${owner}/SKILL.md`
      );
      expect(skill?.body, owner).toMatch(/\(see `formio-extensions`\)/);
    }
  });
});
