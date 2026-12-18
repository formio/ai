// plugins/README.md is the one page that explains what an extension is, how
// the core library reaches one, and how one is built and released. It has to
// keep up with the directory it describes: every extension is listed there, with
// its package and its install command, the moment it exists.

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  EXTENSION_DIRECTORY_PREFIX,
  extensionDirectories,
  pluginsRoot,
} from '../skill-descriptions/helpers.js';

const readmePath = join(pluginsRoot, 'README.md');
const readme = () => readFileSync(readmePath, 'utf8');

// Short names (`uag`), the name every install command uses.
function extensions(): string[] {
  return extensionDirectories().map((dir) => dir.slice(EXTENSION_DIRECTORY_PREFIX.length));
}

function packageName(name: string): string {
  const pkg = JSON.parse(
    readFileSync(join(pluginsRoot, `${EXTENSION_DIRECTORY_PREFIX}${name}`, 'package.json'), 'utf8')
  ) as {
    name: string;
  };
  return pkg.name;
}

function section(text: string, heading: string): string {
  const start = text.indexOf(`\n${heading}\n`);
  if (start === -1) return '';
  const rest = text.slice(start + heading.length + 2);
  const next = rest.search(/\n## /);
  return next === -1 ? rest : rest.slice(0, next);
}

describe('plugins/README.md', () => {
  it('exists', () => {
    expect(existsSync(readmePath)).toBe(true);
  });

  it.each(extensions())('lists %s with its package, README and install command', (name) => {
    const available = section(readme(), '## Available extensions');
    expect(available).toContain(`](./${EXTENSION_DIRECTORY_PREFIX}${name}/)`);
    expect(available).toContain(packageName(name));
    expect(available).toContain(`npx skills add formio/${name}`);
    expect(available).toContain(`/plugin install formio-ai-${name}@formio`);
  });

  it('draws the plugin structure and the on-demand loading as diagrams', () => {
    const diagrams = readme().match(/```mermaid\n/g) ?? [];
    expect(diagrams.length).toBeGreaterThanOrEqual(2);
    expect(section(readme(), '## How the plugin is structured')).toContain('```mermaid');
    expect(section(readme(), '## How skills load on demand')).toContain('```mermaid');
  });

  it('names the catalog skill and the core check that connect core and extensions', () => {
    expect(readme()).toContain('formio-extensions');
    expect(readme()).toContain('## Requires the Form.io core library');
  });

  it('documents adding an extension', () => {
    expect(section(readme(), '## Adding an extension')).not.toBe('');
  });

  it('has no broken relative link', () => {
    const LINK = /\]\(([^)\s#]+)(?:#[^)\s]*)?\)/g;
    const broken = [...readme().matchAll(LINK)]
      .map((match) => match[1])
      .filter((target) => !/^[a-z]+:/.test(target))
      .filter((target) => !existsSync(resolve(dirname(readmePath), target)));
    expect(broken).toEqual([]);
  });
});
