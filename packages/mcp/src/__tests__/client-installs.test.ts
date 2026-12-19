// What each client would install from this repository (`multi-client-distribution`
// spec). `pnpm check:clients` reads each client's marketplace index at the
// repository root, resolves every entry to its plugin directory, loads the
// manifest that client prefers there, and reports the skills directory and the
// `formio-mcp` server it would load. It launches no client.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const REPO_ROOT = path.resolve(__dirname, '../../../..');
const CLIENTS = ['claude-code', 'cursor', 'codex', 'copilot'];

interface ResolvedInstall {
  client: string;
  plugin: string;
  manifest: string;
  skills: string[];
  server: { command: string; args: string[] } | null;
}

interface Report {
  installs: ResolvedInstall[];
  problems: string[];
}

function check(args: string[] = []): {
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

describe('pnpm check:clients against this repository', () => {
  const { report, status, output } = check();

  it('exits 0 with no problems', () => {
    expect(status, output).toBe(0);
    expect(report?.problems).toEqual([]);
  });

  it('resolves both plugins for every client', () => {
    const pairs = (report?.installs ?? []).map((install) => `${install.client}:${install.plugin}`);
    for (const client of CLIENTS) {
      expect(pairs).toContain(`${client}:formio-ai`);
      expect(pairs).toContain(`${client}:formio-ai-uag`);
    }
  });

  it('loads the manifest each client prefers', () => {
    const manifestFor = (client: string) =>
      report?.installs.find(
        (install) => install.client === client && install.plugin === 'formio-ai'
      )?.manifest;
    expect(manifestFor('claude-code')).toBe('.claude-plugin/plugin.json');
    expect(manifestFor('cursor')).toBe('.cursor-plugin/plugin.json');
    expect(manifestFor('codex')).toBe('plugin.json');
    expect(manifestFor('copilot')).toBe('plugin.json');
  });

  it('gives every client the core skills and the formio-mcp server, and no extension a server', () => {
    for (const install of report?.installs ?? []) {
      if (install.plugin === 'formio-ai') {
        expect(install.skills, install.client).toContain('formio-application');
        expect(install.server?.command, install.client).toMatch(/^(node|npx)$/);
      } else {
        expect(install.skills.length, `${install.client}:${install.plugin}`).toBeGreaterThan(0);
        expect(install.server, `${install.client}:${install.plugin}`).toBeNull();
      }
    }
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

describe('pnpm check:clients refuses a broken install', () => {
  const scratch: string[] = [];
  const scratchRoot = () => {
    const root = scratchRepository();
    scratch.push(root);
    return root;
  };
  afterEach(() => {
    for (const root of scratch.splice(0)) fs.rmSync(root, { recursive: true, force: true });
  });

  it('accepts the unbroken scratch repository', () => {
    const { status, report, output } = check([`--root=${scratchRoot()}`]);
    expect(status, output).toBe(0);
    expect(report?.installs).toHaveLength(8);
  });

  it('names the client and plugin whose skills are missing', () => {
    const root = scratchRoot();
    fs.rmSync(path.join(root, 'plugins/formio-ai-demo/skills'), { recursive: true });
    const { status, report } = check([`--root=${root}`]);
    expect(status).not.toBe(0);
    expect(report?.problems.join('\n')).toMatch(/codex: formio-ai-demo .*skills/);
  });

  it('names a client whose index points at a directory with no manifest it reads', () => {
    const root = scratchRoot();
    fs.rmSync(path.join(root, 'plugins/formio-ai/plugin.json'));
    const { report } = check([`--root=${root}`]);
    const problems = report?.problems.join('\n') ?? '';
    expect(problems).toMatch(/codex: formio-ai .*plugin\.json/);
    expect(problems).toMatch(/copilot: formio-ai .*plugin\.json/);
    expect(problems).not.toMatch(/claude-code: formio-ai /);
  });

  it('refuses a core plugin a client would load without its server', () => {
    const root = scratchRoot();
    fs.rmSync(path.join(root, 'plugins/formio-ai/mcp.json'));
    const { report } = check([`--root=${root}`]);
    expect(report?.problems.join('\n')).toMatch(/codex: formio-ai .*formio-mcp/);
  });

  it('refuses an extension that declares a server of its own', () => {
    const root = scratchRoot();
    const file = path.join(root, 'plugins/formio-ai-demo/.cursor-plugin/plugin.json');
    fs.writeFileSync(
      file,
      JSON.stringify({
        name: 'formio-ai-demo',
        skills: 'skills',
        mcpServers: { x: { command: 'node' } },
      })
    );
    const { report } = check([`--root=${root}`]);
    expect(report?.problems.join('\n')).toMatch(/cursor: formio-ai-demo .*server/);
  });

  it('refuses an index entry whose manifest declares another name', () => {
    const root = scratchRoot();
    const file = path.join(root, 'plugins/formio-ai-demo/.claude-plugin/plugin.json');
    fs.writeFileSync(file, JSON.stringify({ name: 'something-else' }));
    const { report } = check([`--root=${root}`]);
    expect(report?.problems.join('\n')).toMatch(/claude-code: formio-ai-demo .*something-else/);
  });

  it('reports an index that is not valid JSON as a problem rather than crashing', () => {
    const root = scratchRoot();
    fs.writeFileSync(path.join(root, '.github/plugin/marketplace.json'), '{ "plugins": [');
    const { status, report, output } = check([`--root=${root}`]);
    expect(status).not.toBe(0);
    expect(report?.problems.join('\n'), output).toMatch(/copilot: .*marketplace\.json .*JSON/);
    expect(report?.installs.some((install) => install.client === 'codex')).toBe(true);
  });

  it('reports a manifest that is not valid JSON as a problem naming the client and plugin', () => {
    const root = scratchRoot();
    fs.writeFileSync(path.join(root, 'plugins/formio-ai-demo/plugin.json'), '{');
    const { report, output } = check([`--root=${root}`]);
    expect(report?.problems.join('\n'), output).toMatch(/codex: formio-ai-demo .*JSON/);
  });

  it('refuses an index whose plugins field is not a list', () => {
    const root = scratchRoot();
    fs.writeFileSync(
      path.join(root, '.cursor-plugin/marketplace.json'),
      JSON.stringify({ name: 'formio', plugins: { 'formio-ai': './plugins/formio-ai' } })
    );
    const { status, report, output } = check([`--root=${root}`]);
    expect(status).not.toBe(0);
    expect(report?.problems.join('\n'), output).toMatch(/cursor: .*plugins/);
  });

  it('reads a server declaration the manifest names by file path', () => {
    const root = scratchRoot();
    const dir = path.join(root, 'plugins/formio-ai');
    fs.writeFileSync(
      path.join(dir, 'servers.json'),
      JSON.stringify({ mcpServers: { 'formio-mcp': { command: 'node', args: ['x.js'] } } })
    );
    fs.writeFileSync(
      path.join(dir, '.claude-plugin/plugin.json'),
      JSON.stringify({ name: 'formio-ai', mcpServers: './servers.json' })
    );
    const { status, report, output } = check([`--root=${root}`]);
    expect(status, output).toBe(0);
    const install = report?.installs.find(
      (entry) => entry.client === 'claude-code' && entry.plugin === 'formio-ai'
    );
    expect(install?.server).toEqual({ command: 'node', args: ['x.js'] });
  });

  it('refuses an extension whose plugin root carries a .mcp.json', () => {
    const root = scratchRoot();
    fs.writeFileSync(
      path.join(root, 'plugins/formio-ai-demo/.mcp.json'),
      JSON.stringify({ mcpServers: { x: { command: 'node' } } })
    );
    const { report } = check([`--root=${root}`]);
    const problems = report?.problems.join('\n') ?? '';
    expect(problems).toMatch(/claude-code: formio-ai-demo .*server/);
    expect(problems).toMatch(/cursor: formio-ai-demo .*server/);
  });

  it('accepts --root and --plugin with their value as the next argument', () => {
    const root = scratchRoot();
    const moved = path.join(root, 'elsewhere');
    fs.renameSync(path.join(root, 'plugins/formio-ai-demo'), moved);
    const { status, report, output } = check([
      '--root',
      root,
      '--plugin',
      `formio-ai-demo=${moved}`,
    ]);
    expect(status, output).toBe(0);
    expect(report?.installs.filter((install) => install.plugin === 'formio-ai-demo')).toHaveLength(
      4
    );
  });

  it('refuses a --plugin value with no = and an argument it does not know', () => {
    expect(check(['--plugin=formio-ai-demo']).status).toBe(2);
    expect(check(['--roots=/tmp']).status).toBe(2);
  });

  // A built plugin is checked by mapping each name to its build output.
  it('resolves a plugin from the directory --plugin maps it to', () => {
    const root = scratchRoot();
    const moved = path.join(root, 'elsewhere');
    fs.renameSync(path.join(root, 'plugins/formio-ai-demo'), moved);
    const { status, output } = check([`--root=${root}`, `--plugin=formio-ai-demo=${moved}`]);
    expect(status, output).toBe(0);
  });
});
