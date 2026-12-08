// Build and release of extensions (`extension-release` spec).
//
// An extension is a plugin of its own: `pnpm build:extension <name>` builds
// `dist/extensions/<name>/`, Changesets versions and `pnpm -r publish` publishes
// it as `@formio/ai-<name>`, the core marketplace lists it with an `npm` source
// pinned to that version, and the release syncs the published tarball to the
// extension's public install repository through a pull request.
//
// Driven through the CLI rather than by importing the scripts, like the manifest
// sync tests: scripts/ live outside this package's rootDir. Every failure case
// runs on a scratch copy, so no test can leave the committed tree modified.

import { execSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';

const REPO_ROOT = path.resolve(__dirname, '../../../..');
const EXTENSION_SRC = path.join(REPO_ROOT, 'extensions/uag');
const DIST_EXTENSION = path.join(REPO_ROOT, 'dist/extensions/uag');
const MARKETPLACE = path.join(REPO_ROOT, '.claude-plugin/marketplace.json');
const EXTENSION_PACKAGE = '@formio/ai-uag';
const CORE_PACKAGE = '@formio/ai';
const MANIFESTS = ['.claude-plugin/plugin.json', '.cursor-plugin/plugin.json', 'plugin.json'];

type Json = Record<string, unknown>;

function readJson(file: string): Json {
  return JSON.parse(fs.readFileSync(file, 'utf8')) as Json;
}

function writeJson(file: string, value: unknown): void {
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

function extensionVersion(): string {
  return readJson(path.join(EXTENSION_SRC, 'package.json')).version as string;
}

function run(
  args: string[],
  env: NodeJS.ProcessEnv = process.env
): { output: string; status: number | null } {
  const result = spawnSync('pnpm', args, { cwd: REPO_ROOT, encoding: 'utf8', env });
  return { output: `${result.stdout}${result.stderr}`, status: result.status };
}

function scratch(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

/** A copy of the extension source and of the core marketplace, to break on purpose. */
function scratchExtension(): { source: string; marketplace: string; out: string } {
  const root = scratch('extension-build-');
  const source = path.join(root, 'uag');
  fs.cpSync(EXTENSION_SRC, source, {
    recursive: true,
    filter: (src) => path.basename(src) !== 'node_modules',
  });
  const marketplace = path.join(root, 'marketplace.json');
  fs.copyFileSync(MARKETPLACE, marketplace);
  return { source, marketplace, out: path.join(root, 'dist') };
}

function buildScratch(copy: { source: string; marketplace: string; out: string }) {
  return run([
    'build:extension',
    'uag',
    `--source=${copy.source}`,
    `--out=${copy.out}`,
    `--marketplace=${copy.marketplace}`,
  ]);
}

describe('pnpm build:extension uag', () => {
  beforeAll(() => {
    fs.rmSync(DIST_EXTENSION, { recursive: true, force: true });
    execSync('pnpm build:extension uag', { cwd: REPO_ROOT, stdio: 'pipe' });
  }, 60_000);

  it('writes dist/extensions/uag with the skill and its examples', () => {
    expect(fs.existsSync(path.join(DIST_EXTENSION, 'skills/formio-uag/SKILL.md'))).toBe(true);
    expect(fs.existsSync(path.join(DIST_EXTENSION, 'examples/claim-formflow.md'))).toBe(true);
    expect(fs.existsSync(path.join(DIST_EXTENSION, 'package.json'))).toBe(true);
  });

  it('carries no node_modules', () => {
    expect(fs.existsSync(path.join(DIST_EXTENSION, 'node_modules'))).toBe(false);
  });

  it.each(MANIFESTS)('stamps the package version into %s', (manifest) => {
    expect(readJson(path.join(DIST_EXTENSION, manifest)).version).toBe(extensionVersion());
  });
});

describe('the extension build refuses a broken source', () => {
  it('fails on a missing manifest, naming it', () => {
    const copy = scratchExtension();
    try {
      fs.rmSync(path.join(copy.source, '.cursor-plugin/plugin.json'));
      const { output, status } = buildScratch(copy);
      expect(status).not.toBe(0);
      expect(output).toContain('.cursor-plugin/plugin.json');
    } finally {
      fs.rmSync(path.dirname(copy.source), { recursive: true, force: true });
    }
  }, 30_000);

  it('fails when a source manifest disagrees with package.json', () => {
    const copy = scratchExtension();
    try {
      const manifest = path.join(copy.source, 'plugin.json');
      writeJson(manifest, { ...readJson(manifest), version: '9.9.9' });
      const { output, status } = buildScratch(copy);
      expect(status).not.toBe(0);
      expect(output).toContain('plugin.json');
      expect(output).toContain('sync:versions');
    } finally {
      fs.rmSync(path.dirname(copy.source), { recursive: true, force: true });
    }
  }, 30_000);

  it('fails when a manifest declares an MCP server', () => {
    const copy = scratchExtension();
    try {
      const manifest = path.join(copy.source, '.claude-plugin/plugin.json');
      writeJson(manifest, { ...readJson(manifest), mcpServers: { x: { command: 'x' } } });
      const { output, status } = buildScratch(copy);
      expect(status).not.toBe(0);
      expect(output).toContain('mcpServers');
    } finally {
      fs.rmSync(path.dirname(copy.source), { recursive: true, force: true });
    }
  }, 30_000);

  it('fails when the core marketplace pins another version, naming the entry', () => {
    const copy = scratchExtension();
    try {
      const marketplace = readJson(copy.marketplace) as { plugins: Json[] };
      writeJson(copy.marketplace, {
        ...marketplace,
        plugins: marketplace.plugins.map((entry) =>
          entry.name === 'formio-ai-uag'
            ? { ...entry, source: { ...(entry.source as Json), version: '9.9.9' } }
            : entry
        ),
      });
      const { output, status } = buildScratch(copy);
      expect(status).not.toBe(0);
      expect(output).toContain('formio-ai-uag');
      expect(output).toContain('sync:versions');
    } finally {
      fs.rmSync(path.dirname(copy.source), { recursive: true, force: true });
    }
  }, 30_000);

  it('passes on an unbroken copy', () => {
    const copy = scratchExtension();
    try {
      const { output, status } = buildScratch(copy);
      expect(output).not.toMatch(/Error/);
      expect(status).toBe(0);
      expect(fs.existsSync(path.join(copy.out, 'skills/formio-uag/SKILL.md'))).toBe(true);
    } finally {
      fs.rmSync(path.dirname(copy.source), { recursive: true, force: true });
    }
  }, 30_000);
});

describe('the core marketplace lists the extension as its own plugin', () => {
  const plugins = (readJson(MARKETPLACE) as { plugins: Json[] }).plugins;

  // The skills CLI offers every plugin whose source is a string, so a second
  // string source would put the extension back into `npx skills add formio/ai`.
  it('has exactly one string-source entry: the core plugin', () => {
    expect(
      plugins
        .filter((entry) => typeof entry.source === 'string')
        .map((entry) => [entry.name, entry.source])
    ).toEqual([['formio-ai', './plugin']]);
  });

  it('lists formio-ai-uag from npm, pinned to the extension version, depending on core', () => {
    const entry = plugins.find((plugin) => plugin.name === 'formio-ai-uag');
    expect(entry).toBeDefined();
    expect(entry?.source).toEqual({
      source: 'npm',
      package: EXTENSION_PACKAGE,
      version: extensionVersion(),
    });
    expect(entry?.dependencies).toEqual(['formio-ai']);
  });

  it('pnpm sync:versions writes the pin, and --check reports it', () => {
    const dir = scratch('marketplace-pin-');
    const target = path.join(dir, 'marketplace.json');
    try {
      const marketplace = readJson(MARKETPLACE) as { plugins: Json[] };
      writeJson(target, {
        ...marketplace,
        plugins: marketplace.plugins.map((entry) =>
          entry.name === 'formio-ai-uag'
            ? { ...entry, source: { ...(entry.source as Json), version: '0.0.0-stale' } }
            : entry
        ),
      });

      const check = run(['sync:versions', '--check', `--marketplace=${target}`]);
      expect(check.status).not.toBe(0);
      expect(check.output).toContain('formio-ai-uag');

      expect(run(['sync:versions', `--marketplace=${target}`]).status).toBe(0);
      const synced = (readJson(target) as { plugins: Json[] }).plugins.find(
        (entry) => entry.name === 'formio-ai-uag'
      );
      expect((synced?.source as Json).version).toBe(extensionVersion());
      expect(run(['sync:versions', '--check', `--marketplace=${target}`]).status).toBe(0);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }, 60_000);

  it('the committed tree is in sync', () => {
    const { output, status } = run(['sync:versions', '--check']);
    expect(output).toContain(EXTENSION_PACKAGE);
    expect(status).toBe(0);
  }, 30_000);
});

describe('release coverage for an extension', () => {
  function changesetDir(entries: Record<string, string>): string {
    const dir = scratch('changesets-');
    fs.writeFileSync(path.join(dir, 'README.md'), '# Changesets\n', 'utf8');
    fs.writeFileSync(path.join(dir, 'config.json'), '{}\n', 'utf8');
    for (const [name, body] of Object.entries(entries)) {
      fs.writeFileSync(path.join(dir, name), body, 'utf8');
    }
    return dir;
  }

  const changed = 'extensions/uag/skills/formio-uag/SKILL.md';

  it('requires an @formio/ai-uag changeset, and not an @formio/ai one', () => {
    const dir = changesetDir({});
    try {
      const { output, status } = run(['check:releases', `--changed=${changed}`, dir]);
      expect(status).not.toBe(0);
      const missing = output.match(/releasing it: (.*)/)?.[1]?.split(', ') ?? [];
      expect(missing).toEqual([EXTENSION_PACKAGE]);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }, 30_000);

  it('passes with only an @formio/ai-uag changeset', () => {
    const dir = changesetDir({ 'a.md': `---\n'${EXTENSION_PACKAGE}': patch\n---\n\nFix.\n` });
    try {
      expect(run(['check:releases', `--changed=${changed}`, dir]).status).toBe(0);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }, 30_000);

  it('an @formio/ai changeset does not cover it', () => {
    const dir = changesetDir({ 'a.md': `---\n'${CORE_PACKAGE}': patch\n---\n\nFix.\n` });
    try {
      expect(run(['check:releases', `--changed=${changed}`, dir]).status).not.toBe(0);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }, 30_000);

  it('ignores the extension changelog', () => {
    const dir = changesetDir({});
    try {
      expect(run(['check:releases', '--changed=extensions/uag/CHANGELOG.md', dir]).status).toBe(0);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }, 30_000);
});

describe('the sync to the install repository', () => {
  let tarball: string;
  let packDir: string;

  beforeAll(() => {
    execSync('pnpm build:extension uag', { cwd: REPO_ROOT, stdio: 'pipe' });
    packDir = scratch('extension-pack-');
    const packed = execSync(`npm pack ${DIST_EXTENSION} --pack-destination ${packDir} --json`, {
      cwd: REPO_ROOT,
      encoding: 'utf8',
    });
    const [{ filename }] = JSON.parse(packed) as Array<{ filename: string }>;
    tarball = path.join(packDir, filename);
  }, 60_000);

  function seededCheckout(): string {
    const checkout = scratch('install-repo-');
    fs.mkdirSync(path.join(checkout, 'agent-plugin/skills/stale'), { recursive: true });
    fs.writeFileSync(path.join(checkout, 'agent-plugin/skills/stale/SKILL.md'), 'old\n');
    fs.writeFileSync(path.join(checkout, 'README.md'), '# The product\n');
    return checkout;
  }

  function sync(checkout: string) {
    return run(['sync:extension', 'uag', `--tarball=${tarball}`, `--checkout=${checkout}`]);
  }

  it('replaces agent-plugin/ with the tarball and leaves the rest of the repository', () => {
    const checkout = seededCheckout();
    try {
      const { output, status } = sync(checkout);
      expect(output).not.toMatch(/Error/);
      expect(status).toBe(0);
      expect(fs.existsSync(path.join(checkout, 'agent-plugin/skills/stale'))).toBe(false);
      expect(
        fs.readFileSync(path.join(checkout, 'agent-plugin/skills/formio-uag/SKILL.md'), 'utf8')
      ).toBe(fs.readFileSync(path.join(DIST_EXTENSION, 'skills/formio-uag/SKILL.md'), 'utf8'));
      expect(readJson(path.join(checkout, 'agent-plugin/.claude-plugin/plugin.json')).version).toBe(
        extensionVersion()
      );
      expect(fs.readFileSync(path.join(checkout, 'README.md'), 'utf8')).toBe('# The product\n');
    } finally {
      fs.rmSync(checkout, { recursive: true, force: true });
    }
  }, 30_000);

  it('writes a formio-uag marketplace that depends on the core plugin', () => {
    const checkout = seededCheckout();
    try {
      expect(sync(checkout).status).toBe(0);
      const marketplace = readJson(path.join(checkout, '.claude-plugin/marketplace.json')) as {
        name: string;
        allowCrossMarketplaceDependenciesOn: string[];
        plugins: Json[];
      };
      expect(marketplace.name).toBe('formio-uag');
      expect(marketplace.allowCrossMarketplaceDependenciesOn).toEqual(['formio']);
      expect(marketplace.plugins.map((entry) => [entry.name, entry.source])).toEqual([
        ['formio-ai-uag', './agent-plugin'],
      ]);
      expect(marketplace.plugins[0].dependencies).toEqual([
        { name: 'formio-ai', marketplace: 'formio' },
      ]);
    } finally {
      fs.rmSync(checkout, { recursive: true, force: true });
    }
  }, 30_000);

  it('is idempotent', () => {
    const checkout = seededCheckout();
    try {
      expect(sync(checkout).status).toBe(0);
      const first = fs.readFileSync(path.join(checkout, '.claude-plugin/marketplace.json'), 'utf8');
      expect(sync(checkout).status).toBe(0);
      expect(fs.readFileSync(path.join(checkout, '.claude-plugin/marketplace.json'), 'utf8')).toBe(
        first
      );
    } finally {
      fs.rmSync(checkout, { recursive: true, force: true });
    }
  }, 60_000);

  // The npm publish has already succeeded when the sync runs, and the sync can be
  // re-run, so a missing secret is a warning rather than a failed release.
  it('warns and succeeds when EXTENSION_SYNC_TOKEN is absent', () => {
    const env = { ...process.env };
    delete env.EXTENSION_SYNC_TOKEN;
    const { output, status } = run(['sync:extension', 'uag', `--tarball=${tarball}`], env);
    expect(status).toBe(0);
    expect(output).toContain('::warning::');
    expect(output).toContain('EXTENSION_SYNC_TOKEN');
  }, 30_000);
});

describe('the release workflow syncs extensions', () => {
  const workflow = fs.readFileSync(path.join(REPO_ROOT, '.github/workflows/release.yml'), 'utf8');
  const job = workflow.match(/\n {2}extension-sync:\n([\s\S]*?)(?=\n {2}[\w-]+:\n|$)/)?.[1] ?? '';

  it('has an extension-sync job that runs the sync script', () => {
    expect(job).toContain('pnpm sync:extension');
  });

  it('reads EXTENSION_SYNC_TOKEN and no other secret', () => {
    const secrets = [...job.matchAll(/secrets\.([A-Z_]+)/g)].map((match) => match[1]);
    expect([...new Set(secrets)]).toEqual(['EXTENSION_SYNC_TOKEN']);
  });
});
