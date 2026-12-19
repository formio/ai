// What each client would install from this repository (`multi-client-distribution`
// spec). `checkClientInstalls` reads each client's marketplace index at the
// repository root, resolves every entry to its plugin directory, loads the
// manifest that client prefers there, and reports the skills directory and the
// `formio-mcp` server it would load. It launches no client.
//
// The resolver is pure, so most cases call it directly on a scratch repository;
// a few run `pnpm check:clients` for its argument parsing and exit codes.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';

const REPO_ROOT = path.resolve(__dirname, '../../../..');
const CLIENTS = ['claude-code', 'cursor', 'codex', 'copilot'];

interface ResolvedInstall {
  client: string;
  plugin: string;
  manifest: string;
  source: 'path' | 'npm';
  skills: string[];
  server: { command: string; args: string[] } | null;
}

interface Report {
  installs: ResolvedInstall[];
  problems: string[];
}

interface CheckOptions {
  root: string;
  directories?: Record<string, string>;
}

// The script lives outside this package's rootDir, so it is loaded by path.
const SCRIPT = path.join(REPO_ROOT, 'scripts/check-client-installs.ts');
const { checkClientInstalls } = (await import(SCRIPT)) as {
  checkClientInstalls: (options: CheckOptions) => Report;
};

function cli(args: string[] = []): {
  report: Report | undefined;
  status: number | null;
  output: string;
} {
  const result = spawnSync('pnpm', ['-s', 'check:clients', '--json', ...args], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });
  const output = `${result.stdout}${result.stderr}`;
  try {
    return { report: JSON.parse(result.stdout) as Report, status: result.status, output };
  } catch {
    return { report: undefined, status: result.status, output };
  }
}

describe('the installs this repository offers', () => {
  let report: Report;
  beforeAll(() => {
    report = checkClientInstalls({ root: REPO_ROOT });
  });

  it('has no problems', () => {
    expect(report.problems).toEqual([]);
  });

  it('resolves both plugins for every client', () => {
    const pairs = report.installs.map((install) => `${install.client}:${install.plugin}`);
    for (const client of CLIENTS) {
      expect(pairs).toContain(`${client}:formio-ai`);
      expect(pairs).toContain(`${client}:formio-ai-uag`);
    }
  });

  it('loads the manifest each client prefers', () => {
    const manifestFor = (client: string) =>
      report.installs.find((install) => install.client === client && install.plugin === 'formio-ai')
        ?.manifest;
    expect(manifestFor('claude-code')).toBe('.claude-plugin/plugin.json');
    expect(manifestFor('cursor')).toBe('.cursor-plugin/plugin.json');
    expect(manifestFor('codex')).toBe('plugin.json');
    expect(manifestFor('copilot')).toBe('plugin.json');
  });

  it('gives every client the core skills and the formio-mcp server, and no extension a server', () => {
    for (const install of report.installs) {
      if (install.plugin === 'formio-ai') {
        expect(install.skills, install.client).toContain('formio-application');
        expect(install.server?.command, install.client).toMatch(/^(node|npx)$/);
      } else {
        expect(install.skills.length, `${install.client}:${install.plugin}`).toBeGreaterThan(0);
        expect(install.server, `${install.client}:${install.plugin}`).toBeNull();
      }
    }
  });

  // Claude Code installs an extension from npm. The check reads the local
  // source the package is published from, and says so; the pin itself is
  // `pnpm sync:versions --check`'s.
  it('marks the Claude Code extension as an npm entry checked against its source', () => {
    const uag = report.installs.find(
      (install) => install.client === 'claude-code' && install.plugin === 'formio-ai-uag'
    );
    expect(uag?.source).toBe('npm');
  });
});

// A scratch repository: each client's index listing `formio-ai` and an
// extension by path, and plugin directories the test then breaks one way.
function scratchRepository(): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'client-installs-'));
  const write = (rel: string, value: unknown) => {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), JSON.stringify(value, null, 2));
  };
  const entries = (codex: boolean) =>
    ['formio-ai', 'formio-ai-demo'].map((name) =>
      codex
        ? {
            name,
            source: { source: 'local', path: `./plugins/${name}` },
            policy: { installation: 'AVAILABLE', authentication: 'ON_INSTALL' },
            category: 'Developer Tools',
          }
        : { name, source: `./plugins/${name}` }
    );
  const owner = { name: 'Form.io' };
  write('.claude-plugin/marketplace.json', { name: 'formio', owner, plugins: entries(false) });
  write('.cursor-plugin/marketplace.json', { name: 'formio', owner, plugins: entries(false) });
  write('.agents/plugins/marketplace.json', { name: 'formio', plugins: entries(true) });
  write('.github/plugin/marketplace.json', { name: 'formio', owner, plugins: entries(false) });

  const server = { command: 'npx', args: ['-y', '@formio/mcp@1.0.0'] };
  for (const name of ['formio-ai', 'formio-ai-demo']) {
    const dir = `plugins/${name}`;
    const servers = name === 'formio-ai' ? { mcpServers: { 'formio-mcp': server } } : {};
    write(`${dir}/plugin.json`, {
      $schema: 'https://agent-plugins.org/schemas/1.0.0/plugin.schema.json',
      name,
    });
    write(`${dir}/.claude-plugin/plugin.json`, { name, ...servers });
    write(`${dir}/.cursor-plugin/plugin.json`, { name, skills: 'skills', ...servers });
    if (name === 'formio-ai') {
      write(`${dir}/mcp.json`, {
        $schema: 'https://agent-plugins.org/schemas/1.0.0/mcp.schema.json',
        mcpServers: { 'formio-mcp': { type: 'stdio', ...server } },
      });
    }
    fs.mkdirSync(path.join(root, dir, 'skills/demo'), { recursive: true });
    fs.writeFileSync(path.join(root, dir, 'skills/demo/SKILL.md'), '---\nname: demo\n---\n');
  }
  return root;
}

describe('checkClientInstalls on a scratch repository', () => {
  const scratch: string[] = [];
  const scratchRoot = () => {
    const root = scratchRepository();
    scratch.push(root);
    return root;
  };
  afterEach(() => {
    for (const root of scratch.splice(0)) fs.rmSync(root, { recursive: true, force: true });
  });
  const problemsIn = (root: string, directories?: Record<string, string>) =>
    checkClientInstalls({ root, directories }).problems.join('\n');
  const writeJson = (file: string, value: unknown) =>
    fs.writeFileSync(file, JSON.stringify(value, null, 2));

  it('accepts the unbroken scratch repository', () => {
    const report = checkClientInstalls({ root: scratchRoot() });
    expect(report.problems).toEqual([]);
    expect(report.installs).toHaveLength(8);
  });

  it('names the client and plugin whose skills are missing', () => {
    const root = scratchRoot();
    fs.rmSync(path.join(root, 'plugins/formio-ai-demo/skills'), { recursive: true });
    expect(problemsIn(root)).toMatch(/codex: formio-ai-demo .*skills/);
  });

  it('names a client whose index points at a directory with no manifest it reads', () => {
    const root = scratchRoot();
    fs.rmSync(path.join(root, 'plugins/formio-ai/plugin.json'));
    const problems = problemsIn(root);
    expect(problems).toMatch(/codex: formio-ai .*plugin\.json/);
    expect(problems).toMatch(/copilot: formio-ai .*plugin\.json/);
    expect(problems).not.toMatch(/claude-code: formio-ai /);
  });

  it('refuses a core plugin a client would load without its server', () => {
    const root = scratchRoot();
    fs.rmSync(path.join(root, 'plugins/formio-ai/mcp.json'));
    expect(problemsIn(root)).toMatch(/codex: formio-ai .*formio-mcp/);
  });

  // Claude Code launches the vendored server from the plugin directory, so a
  // missing file breaks the install while the declaration still looks right.
  it('refuses a server that launches a file the plugin does not have', () => {
    const root = scratchRoot();
    const dir = path.join(root, 'plugins/formio-ai');
    writeJson(path.join(dir, '.claude-plugin/plugin.json'), {
      name: 'formio-ai',
      mcpServers: {
        'formio-mcp': { command: 'node', args: ['${CLAUDE_PLUGIN_ROOT}/server/stdio.js'] },
      },
    });
    expect(problemsIn(root)).toMatch(/claude-code: formio-ai .*server\/stdio\.js/);

    fs.mkdirSync(path.join(dir, 'server'));
    fs.writeFileSync(path.join(dir, 'server/stdio.js'), '');
    expect(problemsIn(root)).toBe('');
  });

  it('refuses an extension that declares a server of its own', () => {
    const root = scratchRoot();
    writeJson(path.join(root, 'plugins/formio-ai-demo/.cursor-plugin/plugin.json'), {
      name: 'formio-ai-demo',
      skills: 'skills',
      mcpServers: { x: { command: 'node' } },
    });
    expect(problemsIn(root)).toMatch(/cursor: formio-ai-demo .*server/);
  });

  it('refuses an extension whose plugin root carries a .mcp.json', () => {
    const root = scratchRoot();
    writeJson(path.join(root, 'plugins/formio-ai-demo/.mcp.json'), {
      mcpServers: { x: { command: 'node' } },
    });
    const problems = problemsIn(root);
    expect(problems).toMatch(/claude-code: formio-ai-demo .*server/);
    expect(problems).toMatch(/cursor: formio-ai-demo .*server/);
  });

  it('refuses an index entry whose manifest declares another name', () => {
    const root = scratchRoot();
    writeJson(path.join(root, 'plugins/formio-ai-demo/.claude-plugin/plugin.json'), {
      name: 'something-else',
    });
    expect(problemsIn(root)).toMatch(/claude-code: formio-ai-demo .*something-else/);
  });

  it('reports an index that is not valid JSON and still checks the other clients', () => {
    const root = scratchRoot();
    fs.writeFileSync(path.join(root, '.github/plugin/marketplace.json'), '{ "plugins": [');
    const report = checkClientInstalls({ root });
    expect(report.problems.join('\n')).toMatch(/copilot: .*marketplace\.json .*JSON/);
    expect(report.installs.some((install) => install.client === 'codex')).toBe(true);
  });

  it('reports a manifest that is not valid JSON, naming the client and plugin', () => {
    const root = scratchRoot();
    fs.writeFileSync(path.join(root, 'plugins/formio-ai-demo/plugin.json'), '{');
    expect(problemsIn(root)).toMatch(/codex: formio-ai-demo .*JSON/);
  });

  it('refuses an index whose plugins field is not a list', () => {
    const root = scratchRoot();
    writeJson(path.join(root, '.cursor-plugin/marketplace.json'), {
      name: 'formio',
      plugins: { 'formio-ai': './plugins/formio-ai' },
    });
    expect(problemsIn(root)).toMatch(/cursor: .*plugins/);
  });

  it('reads a server declaration the manifest names by file path', () => {
    const root = scratchRoot();
    const dir = path.join(root, 'plugins/formio-ai');
    writeJson(path.join(dir, 'servers.json'), {
      mcpServers: { 'formio-mcp': { command: 'npx', args: ['-y', 'x'] } },
    });
    writeJson(path.join(dir, '.claude-plugin/plugin.json'), {
      name: 'formio-ai',
      mcpServers: './servers.json',
    });
    const report = checkClientInstalls({ root });
    expect(report.problems).toEqual([]);
    const install = report.installs.find(
      (entry) => entry.client === 'claude-code' && entry.plugin === 'formio-ai'
    );
    expect(install?.server).toEqual({ command: 'npx', args: ['-y', 'x'] });
  });

  it('resolves an npm entry to the plugin directory publishing that package, and says so', () => {
    const root = scratchRoot();
    writeJson(path.join(root, 'plugins/formio-ai-demo/package.json'), { name: '@formio/ai-demo' });
    const index = path.join(root, '.claude-plugin/marketplace.json');
    const marketplace = JSON.parse(fs.readFileSync(index, 'utf8')) as {
      plugins: Array<{ name: string; source: unknown }>;
    };
    writeJson(index, {
      ...marketplace,
      plugins: marketplace.plugins.map((entry) =>
        entry.name === 'formio-ai-demo'
          ? { ...entry, source: { source: 'npm', package: '@formio/ai-demo', version: '1.0.0' } }
          : entry
      ),
    });
    const report = checkClientInstalls({ root });
    expect(report.problems).toEqual([]);
    const demo = report.installs.find(
      (entry) => entry.client === 'claude-code' && entry.plugin === 'formio-ai-demo'
    );
    expect(demo?.source).toBe('npm');
  });

  // A built plugin is checked by mapping each name to its build output.
  it('resolves a plugin from the directory it is mapped to', () => {
    const root = scratchRoot();
    const moved = path.join(root, 'elsewhere');
    fs.renameSync(path.join(root, 'plugins/formio-ai-demo'), moved);
    expect(problemsIn(root)).toMatch(/formio-ai-demo .*no plugin directory/);
    expect(problemsIn(root, { 'formio-ai-demo': moved })).toBe('');
  });
});

describe('pnpm check:clients', () => {
  const scratch: string[] = [];
  afterEach(() => {
    for (const root of scratch.splice(0)) fs.rmSync(root, { recursive: true, force: true });
  });

  it('exits 0 on this repository and prints the report as JSON', () => {
    const { status, report, output } = cli();
    expect(status, output).toBe(0);
    expect(report?.installs.length).toBeGreaterThan(0);
  });

  it('exits 1 and names the problem when an install is broken', () => {
    const root = scratchRepository();
    scratch.push(root);
    fs.rmSync(path.join(root, 'plugins/formio-ai-demo/skills'), { recursive: true });
    const { status, report } = cli([`--root=${root}`]);
    expect(status).toBe(1);
    expect(report?.problems.join('\n')).toMatch(/formio-ai-demo .*skills/);
  });

  it('accepts --root and --plugin with their value as the next argument', () => {
    const root = scratchRepository();
    scratch.push(root);
    const moved = path.join(root, 'elsewhere');
    fs.renameSync(path.join(root, 'plugins/formio-ai-demo'), moved);
    const { status, report, output } = cli(['--root', root, '--plugin', `formio-ai-demo=${moved}`]);
    expect(status, output).toBe(0);
    expect(report?.installs.filter((install) => install.plugin === 'formio-ai-demo')).toHaveLength(
      4
    );
  });

  it('exits 2 on a --plugin value with no = and on an argument it does not know', () => {
    expect(cli(['--plugin=formio-ai-demo']).status).toBe(2);
    expect(cli(['--roots=/tmp']).status).toBe(2);
  });
});
