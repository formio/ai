// `pnpm sync:claude-directory` — builds the tree the Claude plugin directory
// reads, and publishes it to the `claude-directory` branch.
//
// The directory fixes a listing's repository and path when it is created; only
// the branch can change. The formio-ai listing reads `plugin/`, where the plugin
// lived before it moved to plugins/formio-ai/, so this branch keeps it there.
//
// The tree differs from plugins/formio-ai/ in what the directory requires, and
// nothing else:
//
// - Claude Code's files only. The other clients' manifests, their mcp.json and
//   the changelog have no reader here.
// - The icon at .claude-plugin/icon.png.
// - No command or address that installs another plugin. formio-extensions names
//   the extension and suggests installing it; README.md is where the user finds it.
// - No text that adds an MCP server. The plugin declares and starts its own, so
//   formio-mcp-setup's configuration steps, written for skills installed without
//   a plugin, are replaced by steps that get the bundled server running.
//
// The replacements are beside this script in claude-directory/, never named
// SKILL.md: the skills CLI would offer one to `npx skills add formio/ai`.
//
// `--out=<dir>` writes the tree and stops. `--publish` commits it on top of the
// branch and pushes, or does nothing when the branch already carries it;
// `--remote=<url>` replaces `origin`.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { REPO_ROOT, readJson } from './extensions.js';

const __filename = fileURLToPath(import.meta.url);
const SOURCE = path.join(REPO_ROOT, 'plugins/formio-ai');
const REPLACEMENTS = path.join(path.dirname(__filename), 'claude-directory');
const BRANCH = 'claude-directory';
const LISTED_PATH = 'plugin';
const COPIED = ['.claude-plugin', 'package.json', 'package-lock.json', 'server', 'skills'];
const ICON = '.claude-plugin/icon.png';
const PROJECT_URLS = 'skills/formio-mcp-setup/references/project-urls.md';
const EXTENSIONS = 'skills/formio-extensions/SKILL.md';
const INSTALL_COLUMN = /\binstall$/;
const OFFER_STEP = /^2\. Offer the extension by the same route .*$/gm;
const FORCED_PAIR_PARAGRAPH = /^The first row is enforced, not merely derived:.*$/gm;

const replacement = (name: string): string =>
  fs.readFileSync(path.join(REPLACEMENTS, name), 'utf8');

function git(cwd: string, args: string[]): string {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (result.status !== 0) {
    throw new Error(`git ${args[0]} failed: ${(result.stderr || result.stdout).trim()}`);
  }
  return result.stdout.trim();
}

/** The reference with its `npx` paragraph replaced; throws if that paragraph moved. */
function directoryProjectUrls(source: string): string {
  const found = source.match(FORCED_PAIR_PARAGRAPH)?.length ?? 0;
  if (found !== 1) {
    throw new Error(
      `${PROJECT_URLS} has ${found} paragraphs starting "The first row is enforced", not 1; ` +
        'update scripts/claude-directory/project-urls-forced-pair.md and this script together.'
    );
  }
  const text = replacement('project-urls-forced-pair.md').trim();
  return source.replace(FORCED_PAIR_PARAGRAPH, () => text);
}

/** The catalog without its install columns, and with the step that reads them replaced. */
function directoryExtensions(source: string): string {
  const lines = source.split('\n');
  const cellsOf = (line: string): string[] => line.slice(1, -1).split('|');
  const header = lines.find((line) => line.startsWith('| Extension |'));
  const kept = cellsOf(header ?? '').flatMap((cell, i) =>
    INSTALL_COLUMN.test(cell.trim()) ? [] : [i]
  );
  const steps = source.match(OFFER_STEP)?.length ?? 0;
  if (kept.length !== 3 || steps !== 1) {
    throw new Error(
      `${EXTENSIONS}'s registry table or its "Offer the extension" step has changed; ` +
        'update scripts/claude-directory/extensions-offer.md and this script together.'
    );
  }
  const offer = replacement('extensions-offer.md').trim();
  return lines
    .map((line) =>
      line.startsWith('|')
        ? `|${cellsOf(line)
            .filter((_, i) => kept.includes(i))
            .join('|')}|`
        : line
    )
    .join('\n')
    .replace('; an install column says how to add it in that client', '')
    .replace(OFFER_STEP, () => offer);
}

/** Writes the branch's whole tree into an empty or absent directory. */
export function buildDirectoryTree(out: string): void {
  const plugin = path.join(out, LISTED_PATH);
  fs.mkdirSync(plugin, { recursive: true });
  COPIED.forEach((entry) =>
    fs.cpSync(path.join(SOURCE, entry), path.join(plugin, entry), {
      recursive: true,
      filter: (src) => path.basename(src) !== '__pycache__',
    })
  );

  const manifestPath = path.join(plugin, '.claude-plugin/plugin.json');
  const manifest = { ...readJson(manifestPath), icon: `./${ICON}` };
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  fs.copyFileSync(path.join(SOURCE, 'assets/formio-logo.png'), path.join(plugin, ICON));

  fs.writeFileSync(
    path.join(plugin, 'skills/formio-mcp-setup/SKILL.md'),
    replacement('formio-mcp-setup.md')
  );
  const projectUrls = path.join(plugin, PROJECT_URLS);
  fs.writeFileSync(projectUrls, directoryProjectUrls(fs.readFileSync(projectUrls, 'utf8')));

  const extensions = path.join(plugin, EXTENSIONS);
  fs.writeFileSync(extensions, directoryExtensions(fs.readFileSync(extensions, 'utf8')));

  fs.writeFileSync(path.join(plugin, 'README.md'), replacement('plugin-readme.md'));
  fs.writeFileSync(path.join(out, 'README.md'), replacement('branch-readme.md'));
  fs.copyFileSync(path.join(REPO_ROOT, 'LICENSE'), path.join(out, 'LICENSE'));
}

/**
 * Commits the tree on the branch's own history, through a temporary index, so
 * neither the checkout nor its current branch is touched. A push the remote
 * refuses because the branch moved fails the run rather than overwriting it.
 */
function publish(remote: string): void {
  const { version } = readJson<{ version: string }>(path.join(SOURCE, 'package.json'));
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'claude-directory-'));
  try {
    buildDirectoryTree(work);
    const inTree = ['--git-dir', git(REPO_ROOT, ['rev-parse', '--absolute-git-dir'])];
    const index = { ...process.env, GIT_INDEX_FILE: `${work}.index` };
    const add = spawnSync('git', [...inTree, '--work-tree', work, 'add', '--all', '--force', '.'], {
      cwd: work,
      encoding: 'utf8',
      env: index,
    });
    const written = spawnSync('git', [...inTree, 'write-tree'], { encoding: 'utf8', env: index });
    if (add.status !== 0 || written.status !== 0) {
      throw new Error(`could not write the tree: ${add.stderr}${written.stderr}`);
    }
    const tree = written.stdout.trim();

    const exists = git(REPO_ROOT, ['ls-remote', '--heads', remote, BRANCH]) !== '';
    if (exists) git(REPO_ROOT, ['fetch', '--quiet', '--no-tags', remote, `refs/heads/${BRANCH}`]);
    const parent = exists ? git(REPO_ROOT, ['rev-parse', 'FETCH_HEAD']) : undefined;
    if (parent && git(REPO_ROOT, ['rev-parse', `${parent}^{tree}`]) === tree) {
      console.log(`✓ ${BRANCH} already carries formio-ai ${version}`);
      return;
    }

    const commit = git(REPO_ROOT, [
      '-c',
      'user.name=formio-ai release',
      '-c',
      'user.email=support@form.io',
      'commit-tree',
      tree,
      ...(parent ? ['-p', parent] : []),
      '-m',
      `formio-ai ${version}`,
    ]);
    git(REPO_ROOT, ['push', '--quiet', remote, `${commit}:refs/heads/${BRANCH}`]);
    console.log(`✓ published formio-ai ${version} to ${BRANCH}`);
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
    fs.rmSync(`${work}.index`, { force: true });
  }
}

if (process.argv[1] && __filename === path.resolve(process.argv[1])) {
  const args = process.argv.slice(2);
  const valued = (flag: string): string | undefined =>
    args.find((arg) => arg.startsWith(`${flag}=`))?.slice(flag.length + 1);
  const out = valued('--out');
  const publishing = args.includes('--publish');
  const unknown = args.filter((arg) => arg !== '--publish' && !/^--(out|remote)=./.test(arg));
  if (unknown.length > 0 || publishing === (out !== undefined)) {
    console.error('Usage: sync-claude-directory --out=<dir> | --publish [--remote=<url>]');
    process.exit(1);
  }
  try {
    if (out !== undefined) {
      if (fs.existsSync(out) && fs.readdirSync(out).length > 0) {
        throw new Error(`${out} is not empty`);
      }
      buildDirectoryTree(out);
      console.log(`✓ wrote the ${BRANCH} tree to ${out}`);
    } else {
      publish(valued('--remote') ?? 'origin');
    }
  } catch (err) {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  }
}
