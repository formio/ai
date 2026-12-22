import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getConfig } from '../config.js';

// The two restriction controls are read once, from the environment of whoever
// launched the server, and are off unless set.

describe('getConfig reads the restriction controls', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.FORMIO_READ_ONLY;
    delete process.env.FORMIO_DISABLED_TOOLS;
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it.each(['true', '1', ' TRUE '])('turns read-only mode on for %j', (value) => {
    process.env.FORMIO_READ_ONLY = value;
    expect(getConfig().readOnly).toBe(true);
  });

  it.each([undefined, '', 'false', '0', 'yes'])('leaves read-only mode off for %j', (value) => {
    if (value !== undefined) process.env.FORMIO_READ_ONLY = value;
    expect(getConfig().readOnly).toBe(false);
  });

  it('splits, trims, drops empty entries and de-duplicates the deny-list', () => {
    process.env.FORMIO_DISABLED_TOOLS = ' project_import , action_delete,,project_import';
    expect(getConfig().disabledTools).toEqual(['project_import', 'action_delete']);
  });

  it.each([undefined, '', ' , '])('has an empty deny-list for %j', (value) => {
    if (value !== undefined) process.env.FORMIO_DISABLED_TOOLS = value;
    expect(getConfig().disabledTools).toEqual([]);
  });
});
