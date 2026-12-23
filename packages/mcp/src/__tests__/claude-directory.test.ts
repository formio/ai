// `pnpm sync:claude-directory` publishes the `claude-directory` branch, which the
// Claude plugin directory reads. The listing's path (`plugin`) cannot change once
// it exists, and the directory refuses a plugin whose text adds an MCP server, so
// the branch holds the Claude Code plugin alone, without the steps that write an
// MCP configuration.
//
// Spawned rather than imported, like the other scripts' tests: scripts/ lives
// outside this package's rootDir.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const SOURCE = path.join(REPO_ROOT, 'plugins/formio-ai');
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'claude-directory-test-'));
const out = path.join(scratch, 'out');
const plugin = path.join(out, 'plugin');

const run = (...args: string[]) =>
  spawnSync('pnpm', ['-s', 'sync:claude-directory', ...args], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });

const git = (cwd: string, ...args: string[]): string => {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (result.status !== 0) throw new Error(result.stderr);
  return result.stdout.trim();
};

const read = (file: string): string => fs.readFileSync(path.join(plugin, file), 'utf8');

const filesUnder = (dir: string): string[] =>
  fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(dir, path.join(entry.parentPath, entry.name)))
    .sort();

beforeAll(() => {
  const result = run(`--out=${out}`);
  if (result.status !== 0) throw new Error(result.stdout + result.stderr);
}, 60_000);

afterAll(() => fs.rmSync(scratch, { recursive: true, force: true }));

describe('the claude-directory tree', () => {
  it('holds the plugin at the path the listing reads', () => {
    expect(fs.readdirSync(out).sort()).toEqual(['LICENSE', 'README.md', 'plugin']);
    expect(fs.readdirSync(plugin).sort()).toEqual([
      '.claude-plugin',
      'README.md',
      'package-lock.json',
      'package.json',
      'server',
      'skills',
    ]);
  });

  it('keeps the released manifest, with the icon where the directory reads it', () => {
    const source = JSON.parse(
      fs.readFileSync(path.join(SOURCE, '.claude-plugin/plugin.json'), 'utf8')
    ) as Record<string, unknown>;
    expect(JSON.parse(read('.claude-plugin/plugin.json'))).toEqual({
      ...source,
      icon: './.claude-plugin/icon.png',
    });
    expect(fs.readFileSync(path.join(plugin, '.claude-plugin/icon.png'))).toEqual(
      fs.readFileSync(path.join(SOURCE, 'assets/formio-logo.png'))
    );
  });

  it('changes no skill file but the setup skill’s two and the extension catalog', () => {
    const skills = path.join(SOURCE, 'skills');
    expect(filesUnder(path.join(plugin, 'skills'))).toEqual(filesUnder(skills));
    const changed = filesUnder(skills).filter(
      (file) =>
        !fs
          .readFileSync(path.join(skills, file))
          .equals(fs.readFileSync(path.join(plugin, 'skills', file)))
    );
    expect(changed).toEqual([
      'formio-extensions/SKILL.md',
      'formio-mcp-setup/SKILL.md',
      'formio-mcp-setup/references/project-urls.md',
    ]);
  });

  it('ships the server this commit vendors', () => {
    const server = path.join(SOURCE, 'server');
    expect(filesUnder(path.join(plugin, 'server'))).toEqual(filesUnder(server));
    expect(read('package-lock.json')).toBe(
      fs.readFileSync(path.join(SOURCE, 'package-lock.json'), 'utf8')
    );
  });

  it('tells nobody to add or launch an MCP server the plugin does not declare', () => {
    const offending = filesUnder(plugin)
      .filter((file) => /\.(md|json)$/.test(file) && file !== '.claude-plugin/plugin.json')
      .filter((file) =>
        /mcpServers|mcp_servers|mcp add|(npx|npm (i|install)|pnpm dlx|bunx)\b[^\n]*@formio\/mcp/.test(
          read(file)
        )
      );
    expect(offending).toEqual([]);
  });

  it('suggests extensions by name, with no command or address that installs one', () => {
    const offending = filesUnder(plugin)
      .filter((file) => file.endsWith('.md'))
      .filter((file) => /skills add|plugin (install|add)|marketplace add/.test(read(file)));
    expect(offending).toEqual([]);

    const catalog = read('skills/formio-extensions/SKILL.md');
    expect(catalog).toContain('| Extension | Skill | Covers |\n');
    expect(catalog).toMatch(/^\| Universal Agent Gateway \(UAG\) \| `formio-uag` \| [^|]+ \|$/m);
    expect(catalog).toContain('`formio-ai-uag`');
    expect(catalog).not.toMatch(/install column|install route/);
    expect(catalog).toContain('Do not run the install yourself');
  });

  it('links only to files it holds', () => {
    const broken = filesUnder(plugin)
      .filter((file) => file.endsWith('.md'))
      .flatMap((file) =>
        [
          ...read(file)
            .replace(/^ *```[\s\S]*?^ *```/gm, '')
            .matchAll(/\]\((\.{1,2}\/[^)\s#]+)/g),
        ]
          .map((match) => path.join(plugin, path.dirname(file), match[1]))
          .filter((linked) => !linked.startsWith(plugin) || !fs.existsSync(linked))
          .map((linked) => `${file}: ${path.relative(plugin, linked)}`)
      );
    expect(broken).toEqual([]);
  });

  it('names in its README every host the login page loads from', () => {
    const auth = read('server/auth.js');
    const hosts = [...auth.matchAll(/(?:href|src|url)(?:=|: )["']https:\/\/([^/"']+)/g)].map(
      (match) => match[1]
    );
    expect(hosts.length).toBeGreaterThan(0);
    expect([...new Set(hosts)].filter((host) => !read('README.md').includes(host))).toEqual([]);
  });

  it('keeps the setup skill’s route for a forced pair, on the bundled server', () => {
    const skill = read('skills/formio-mcp-setup/SKILL.md');
    expect(skill).toMatch(/^---\nname: formio-mcp-setup\ndescription: /);
    expect(skill).toContain('node "${CLAUDE_PLUGIN_ROOT}/server/stdio.js" project set --force');
    expect(skill).toContain('project_get');
    expect(skill).toContain('## Never work around missing tools');
    expect(read('skills/formio-mcp-setup/references/project-urls.md')).toContain(
      '(../SKILL.md#a-formio-project-on-your-own-deployment)'
    );
  });
});

describe('publishing the branch', () => {
  it('appends a commit when the tree changed, and pushes nothing when it did not', () => {
    const remote = path.join(scratch, 'remote.git');
    git(scratch, 'init', '--quiet', '--bare', remote);

    const first = run('--publish', `--remote=${remote}`);
    expect(first.status, first.stderr).toBe(0);
    const initial = git(remote, 'rev-parse', 'claude-directory');
    expect(git(remote, 'ls-tree', '--name-only', 'claude-directory').split('\n')).toEqual([
      'LICENSE',
      'README.md',
      'plugin',
    ]);

    const second = run('--publish', `--remote=${remote}`);
    expect(second.status, second.stderr).toBe(0);
    expect(second.stdout).toContain('already carries');
    expect(git(remote, 'rev-parse', 'claude-directory')).toBe(initial);

    // A stale file on the branch is removed, on top of the history it had.
    const clone = path.join(scratch, 'clone');
    git(scratch, 'clone', '--quiet', '--branch=claude-directory', remote, clone);
    fs.writeFileSync(path.join(clone, 'plugin/stale.md'), 'stale\n');
    git(clone, 'add', '--all');
    git(clone, '-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-qm', 'stale');
    git(clone, 'push', '--quiet', 'origin', 'claude-directory');

    const third = run('--publish', `--remote=${remote}`);
    expect(third.status, third.stderr).toBe(0);
    expect(git(remote, 'rev-list', '--count', 'claude-directory')).toBe('3');
    expect(git(remote, 'rev-parse', 'claude-directory^{tree}')).toBe(
      git(remote, 'rev-parse', `${initial}^{tree}`)
    );
  }, 60_000);

  it('refuses to run without a mode', () => {
    expect(run().status).toBe(1);
    expect(run('--publish', '--nonsense').status).toBe(1);
  });
});

describe('the release workflow', () => {
  it('publishes the branch only after a release job that succeeded and shipped', () => {
    const workflow = fs.readFileSync(path.join(REPO_ROOT, '.github/workflows/release.yml'), 'utf8');
    const job = workflow.slice(workflow.indexOf('\n  claude-directory:'));
    const body = job.slice(0, job.indexOf('\n  ###', 1));
    expect(body).toContain('needs: plugin-changeset');
    expect(body).toContain("if: needs.plugin-changeset.outputs.has_changesets != 'true'");
    expect(body).toContain('contents: write');
    expect(body).toContain('pnpm sync:claude-directory --publish');
  });
});
