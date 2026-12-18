// Where plugins live in the repository (`plugin-layout` spec).
//
// Every plugin this repository ships — the core library and each extension —
// is a directory under plugins/ named for the plugin its manifests declare, and
// each client's marketplace index sits at the repository root, beside the
// others, never inside a plugin. The client manifest set a plugin directory
// carries is fixed: Claude Code, Cursor, and the vendor-neutral Agent Plugins
// manifest.

import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const REPO_ROOT = path.resolve(__dirname, '../../../..');
const PLUGINS_ROOT = path.join(REPO_ROOT, 'plugins');
const CORE_PLUGIN = 'formio-ai';
const CLIENT_MANIFESTS = [
  '.claude-plugin/plugin.json',
  '.cursor-plugin/plugin.json',
  'plugin.json',
];

// Each client's marketplace index, at the location that client reads.
const MARKETPLACE_INDEXES = ['.claude-plugin/marketplace.json', '.cursor-plugin/marketplace.json'];

type Json = Record<string, unknown>;

interface MarketplaceEntry {
  name: string;
  source: unknown;
}

function readJson(file: string): Json {
  return JSON.parse(fs.readFileSync(file, 'utf8')) as Json;
}

function pluginDirectories(): string[] {
  if (!fs.existsSync(PLUGINS_ROOT)) return [];
  return fs
    .readdirSync(PLUGINS_ROOT, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

function entriesOf(index: string): MarketplaceEntry[] {
  return (readJson(path.join(REPO_ROOT, index)).plugins ?? []) as MarketplaceEntry[];
}

function filesUnder(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === 'node_modules') return [];
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? filesUnder(full) : [full];
  });
}

describe('plugins live under plugins/, named for their plugin', () => {
  it('holds the core plugin and the UAG extension as siblings', () => {
    expect(pluginDirectories()).toEqual(expect.arrayContaining([CORE_PLUGIN, 'formio-ai-uag']));
  });

  it('accepts only the core plugin and formio-ai-<name> extensions', () => {
    const strays = pluginDirectories().filter(
      (dir) => dir !== CORE_PLUGIN && !/^formio-ai-[a-z0-9]+(-[a-z0-9]+)*$/.test(dir)
    );
    expect(strays).toEqual([]);
  });

  it.each(pluginDirectories())('plugins/%s has a package.json and a skills/ directory', (dir) => {
    expect(fs.existsSync(path.join(PLUGINS_ROOT, dir, 'package.json'))).toBe(true);
    expect(fs.statSync(path.join(PLUGINS_ROOT, dir, 'skills')).isDirectory()).toBe(true);
  });

  it.each(pluginDirectories())(
    'every manifest of plugins/%s declares the directory name',
    (dir) => {
      const mismatches = CLIENT_MANIFESTS.flatMap((manifest) => {
        const file = path.join(PLUGINS_ROOT, dir, manifest);
        if (!fs.existsSync(file)) return [`plugins/${dir}/${manifest} is missing`];
        const declared = readJson(file).name;
        return declared === dir
          ? []
          : [`plugins/${dir}/${manifest} declares name ${JSON.stringify(declared)}`];
      });
      expect(mismatches).toEqual([]);
    }
  );

  it('leaves no plugin/ or extensions/ directory at the repository root', () => {
    expect(fs.existsSync(path.join(REPO_ROOT, 'plugin'))).toBe(false);
    expect(fs.existsSync(path.join(REPO_ROOT, 'extensions'))).toBe(false);
  });
});

describe('each client marketplace index lives at the repository root', () => {
  it('Claude Code lists the core plugin by path and the extension from npm', () => {
    const entries = entriesOf('.claude-plugin/marketplace.json');
    expect(entries.find((entry) => entry.name === CORE_PLUGIN)?.source).toBe(
      `./plugins/${CORE_PLUGIN}`
    );
    expect(entries.find((entry) => entry.name === 'formio-ai-uag')?.source).toMatchObject({
      source: 'npm',
      package: '@formio/ai-uag',
    });
  });

  it('Cursor lists every plugin by path', () => {
    const entries = entriesOf('.cursor-plugin/marketplace.json');
    expect(entries.map((entry) => [entry.name, entry.source])).toEqual(
      pluginDirectories().map((dir) => [dir, `./plugins/${dir}`])
    );
  });

  it.each(MARKETPLACE_INDEXES)(
    'every path source in %s names a plugin directory of the same name',
    (index) => {
      const dangling = entriesOf(index)
        .filter((entry) => typeof entry.source === 'string')
        .flatMap((entry) => {
          const dir = path.resolve(REPO_ROOT, entry.source as string);
          const manifest = path.join(dir, '.claude-plugin/plugin.json');
          const insidePlugins = path.dirname(dir) === PLUGINS_ROOT;
          const declared = fs.existsSync(manifest) ? readJson(manifest).name : undefined;
          return insidePlugins && declared === entry.name
            ? []
            : [`${index} entry ${entry.name} → ${String(entry.source)}`];
        });
      expect(dangling).toEqual([]);
    }
  );

  it('puts no marketplace index inside a plugin directory', () => {
    const nested = fs.existsSync(PLUGINS_ROOT)
      ? filesUnder(PLUGINS_ROOT).filter((file) => path.basename(file) === 'marketplace.json')
      : [];
    expect(nested.map((file) => path.relative(REPO_ROOT, file))).toEqual([]);
  });
});

// Files outside every package that the layout depends on: the build cache must
// see them change, and the server image's build context must leave them out.
describe('repository configuration follows the layout', () => {
  it('turbo invalidates cached tests when a plugin or a marketplace index changes', () => {
    const turbo = readJson(path.join(REPO_ROOT, 'turbo.json')) as {
      globalDependencies?: string[];
    };
    expect(turbo.globalDependencies).toEqual(
      expect.arrayContaining(['plugins/**', ...MARKETPLACE_INDEXES])
    );
  });

  it('the server image build context excludes plugins/ and every client manifest directory', () => {
    const ignored = fs
      .readFileSync(path.join(REPO_ROOT, '.dockerignore'), 'utf8')
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line !== '' && !line.startsWith('#'));
    const manifestDirectories = MARKETPLACE_INDEXES.map((index) => path.dirname(index));
    expect(ignored).toEqual(expect.arrayContaining(['plugins', ...manifestDirectories]));
    expect(ignored).not.toContain('plugin');
  });
});
