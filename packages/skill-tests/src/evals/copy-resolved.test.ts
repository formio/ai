import {
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { copyResolved } from './runner/copy.js';

describe('copyResolved', () => {
  let root: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'copy-resolved-'));
    mkdirSync(join(root, 'seed/src/routes'), { recursive: true });
    writeFileSync(join(root, 'seed/src/routes/home.tsx'), 'home');
    writeFileSync(join(root, 'seed/package.json'), '{}');
    mkdirSync(join(root, 'fixture'));
    symlinkSync('../seed/src', join(root, 'fixture/src'));
    symlinkSync('../seed/package.json', join(root, 'fixture/package.json'));
    writeFileSync(join(root, 'fixture/own.md'), 'own');
  });

  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it('replaces every link below the source with a real copy of its target', () => {
    copyResolved({ source: join(root, 'fixture'), target: join(root, 'workspace') });

    expect(lstatSync(join(root, 'workspace/src')).isSymbolicLink()).toBe(false);
    expect(lstatSync(join(root, 'workspace/src')).isDirectory()).toBe(true);
    expect(lstatSync(join(root, 'workspace/package.json')).isSymbolicLink()).toBe(false);
    expect(readFileSync(join(root, 'workspace/src/routes/home.tsx'), 'utf8')).toBe('home');
    expect(readFileSync(join(root, 'workspace/own.md'), 'utf8')).toBe('own');
  });

  it('leaves the link targets untouched when the copy is edited', () => {
    copyResolved({ source: join(root, 'fixture'), target: join(root, 'workspace') });
    writeFileSync(join(root, 'workspace/src/routes/home.tsx'), 'edited');

    expect(readFileSync(join(root, 'seed/src/routes/home.tsx'), 'utf8')).toBe('home');
  });

  it('skips the paths the filter refuses', () => {
    mkdirSync(join(root, 'fixture/node_modules/x'), { recursive: true });
    writeFileSync(join(root, 'fixture/node_modules/x/index.js'), '');

    copyResolved({
      source: join(root, 'fixture'),
      target: join(root, 'workspace'),
      skip: (path) => /[/\\]node_modules([/\\]|$)/.test(path),
    });

    expect(() => lstatSync(join(root, 'workspace/node_modules'))).toThrow();
    expect(readFileSync(join(root, 'workspace/own.md'), 'utf8')).toBe('own');
  });
});
