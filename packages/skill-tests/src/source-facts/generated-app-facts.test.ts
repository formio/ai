// What an application built with the skills needs, and the steps an agent skipped, found
// by building two applications end to end. Checked against the installed renderer and a
// Form.io 9.9.2 server, where a list request whose `skip` is past the last record
// answers 416 (the SDK has an event for it, `formio.rangeIsNotSatisfiable`).

import { Templates } from '@formio/js';
import { describe, expect, it } from 'vitest';
import { readSkillFile as read, section } from './skill-text.js';

describe('a page past the last record', () => {
  it('formio-api says the server answers 416', () => {
    const list = section(
      read('formio-api/references/runtime-submissions.md'),
      '### GET {projectUrl}/:formPath/submission'
    );
    expect(list).toMatch(/`skip`[^\n]*`416`/);
  });

  it.each([
    'formio-sdk/references/submissions.md',
    'formio-react/resources/references/kernel-contract.md',
  ])('%s carries it to application code', (path) => {
    expect(read(path)).toMatch(/`skip`[^\n]*416|416[^\n]*`skip`/);
  });
});

describe('icons inside a rendered form', () => {
  it('default to Bootstrap Icons in @formio/js', () => {
    const { current } = Templates as unknown as { current: { defaultIconset?: string } };
    expect(current.defaultIconset).toBe('bi');
  });

  it.each([
    'formio-react/BOOTSTRAP.md',
    'formio-react/EXISTING.md',
    'formio-react/embed/references/styling.md',
    'formio-form/references/setup.md',
  ])('%s loads the icon stylesheet', (path) => {
    expect(read(path)).toMatch(/bootstrap-icons\/font\/bootstrap-icons\.(min\.)?css/);
  });
});

describe('approving a plan for the project is not approving the files', () => {
  it.each([
    'formio-application/references/adopt-existing-project.md',
    'formio-application/FRAMEWORK.md',
  ])('%s', (path) => {
    expect(read(path)).toMatch(/not (an )?approval of the file plan/);
  });

  it('adoption hands off only once template.md is on disk', () => {
    const handOff = section(
      read('formio-application/references/adopt-existing-project.md'),
      '## 5. Hand off'
    );
    expect(handOff).toMatch(/`template\.md`[^\n]*`template\.json`[^\n]*(exist|on disk)/);
  });

  it('asks for a sign-in to test with', () => {
    expect(read('formio-application/references/adopt-existing-project.md')).toMatch(/test account/);
    expect(read('formio-react/resources/RESOURCES.md')).toMatch(/test account/);
  });
});
