import { describe, expect, it } from 'vitest';
import {
  gradeCase,
  gradedCall,
  isLookedPast,
  matchesSubset,
  type ToolSelectionCase,
} from './grade.js';

const formGet: ToolSelectionCase = {
  id: 'form-get',
  prompt: 'Show me the contact form.',
  expected: { tool: 'form_get', arguments: { formIdOrPath: 'contact' } },
  must_not: ['form_update'],
};

const none: ToolSelectionCase = { id: 'none', prompt: 'Explain resources.', expected: 'none' };

describe('the tool-selection grader', () => {
  it('passes a call carrying a superset of the expected arguments', () => {
    const verdict = gradeCase({
      testCase: formGet,
      calls: [{ name: 'form_get', input: { formIdOrPath: 'contact', cwd: '/app' } }],
    });
    expect(verdict.pass).toBe(true);
  });

  it('fails a call missing or changing an expected argument', () => {
    expect(
      gradeCase({ testCase: formGet, calls: [{ name: 'form_get', input: { formIdOrPath: 'x' } }] })
        .pass
    ).toBe(false);
    expect(gradeCase({ testCase: formGet, calls: [{ name: 'form_get', input: {} }] }).pass).toBe(
      false
    );
  });

  it('fails a first call the case forbids, naming it', () => {
    const verdict = gradeCase({
      testCase: formGet,
      calls: [{ name: 'form_update', input: {} }],
    });
    expect(verdict.pass).toBe(false);
    expect(verdict.reason).toContain('form_update');
  });

  it('fails a different tool and a missing call', () => {
    expect(gradeCase({ testCase: formGet, calls: [{ name: 'form_list', input: {} }] }).pass).toBe(
      false
    );
    expect(gradeCase({ testCase: formGet, calls: [] }).pass).toBe(false);
  });

  it('passes none only when no tool is called', () => {
    expect(gradeCase({ testCase: none, calls: [] }).pass).toBe(true);
    expect(gradeCase({ testCase: none, calls: [{ name: 'form_list', input: {} }] }).pass).toBe(
      false
    );
  });

  it('looks past a preflight call unless the case expects it', () => {
    const calls = [
      { name: 'project_get', input: {} },
      { name: 'form_get', input: { formIdOrPath: 'contact' } },
    ];
    expect(gradedCall(calls, formGet)?.name).toBe('form_get');
    expect(gradeCase({ testCase: formGet, calls }).pass).toBe(true);
    expect(gradedCall(calls, { ...formGet, expected: { tool: 'project_get' } })?.name).toBe(
      'project_get'
    );
    expect(gradeCase({ testCase: none, calls: [{ name: 'project_get', input: {} }] }).pass).toBe(
      true
    );
  });

  describe('a case that allows a read before its write', () => {
    const update: ToolSelectionCase = {
      id: 'form-update',
      prompt: 'Make the name required.',
      expected: { tool: 'form_update', arguments: { formId: 'f1' } },
      must_not: ['form_create'],
      reads: { form_get: { _id: 'f1' } },
    };
    const read = { name: 'form_get', input: { formIdOrPath: 'f1' } };

    it('grades the write that follows the read', () => {
      const write = { name: 'form_update', input: { formId: 'f1' } };
      expect(gradeCase({ testCase: update, calls: [read, write] }).pass).toBe(true);
      expect(gradeCase({ testCase: update, calls: [write] }).pass).toBe(true);
    });

    it('fails when the read is never followed by the expected write', () => {
      expect(gradeCase({ testCase: update, calls: [read] }).pass).toBe(false);
      expect(
        gradeCase({ testCase: update, calls: [read, { name: 'form_create', input: {} }] }).pass
      ).toBe(false);
      expect(
        gradeCase({ testCase: update, calls: [read, { name: 'form_update', input: {} }] }).pass
      ).toBe(false);
    });

    it('looks past only the reads the case names', () => {
      expect(isLookedPast(read, update)).toBe(true);
      expect(isLookedPast({ name: 'form_list', input: {} }, update)).toBe(false);
      expect(isLookedPast(read, formGet)).toBe(false);
    });
  });

  it('matches nested objects as subsets and other values exactly', () => {
    expect(matchesSubset({ a: { b: 1 } }, { a: { b: 1, c: 2 }, d: 3 })).toBe(true);
    expect(matchesSubset({ a: [1, 2] }, { a: [1, 2, 3] })).toBe(false);
    expect(matchesSubset({ a: true }, { a: 'true' })).toBe(false);
  });
});
