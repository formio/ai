// `pnpm sync:extension <name>` — copies a published extension to its public
// install repository (`formioExtension.installRepository` in its package.json),
// through a pull request that the repository's maintainers merge.
//
// The tree comes from the published npm tarball, so what the install repository
// serves is byte-identical to what npm serves. In the install repository the
// script owns two paths and nothing else:
//
// - `agent-plugin/`, replaced by the tarball's contents. The skills CLI installs
//   from it (`npx skills add formio/uag`), and Claude Code through the marketplace
//   below.
// - `.claude-plugin/marketplace.json`, a marketplace named `formio-<name>` with
//   one relative-source entry. The entry depends on `formio-ai` from the `formio`
//   marketplace, which the root marketplace has to allow by name; a dependency is
//   declared here and never in the extension's plugin.json, and carries no
//   version range, since Claude Code resolves ranges against
//   `<plugin>--v<version>` tags this repository does not create.
//
// `--checkout=<dir>` applies both to an existing directory and stops: no clone,
// no commit, no token. Without it the script needs `EXTENSION_SYNC_TOKEN`, and a
// missing token is a warning rather than a failure — npm and the `formio`
// marketplace are already current by the time the sync runs, and it can be re-run.
// `--tarball=<file>` replaces downloading the published version.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CORE_MARKETPLACE,
  REPO_ROOT,
  extensionDir,
  extensionPackage,
  pluginNameOf,
  readJson,
  type Marketplace,
} from './extensions.js';

const __filename = fileURLToPath(import.meta.url);

export const SYNCED_DIR = 'agent-plugin';
export const TOKEN_VARIABLE = 'EXTENSION_SYNC_TOKEN';
const CORE_PLUGIN = 'formio-ai';
const CORE_MARKETPLACE_NAME = 'formio';

/**
 * Runs a command and returns its trimmed stdout, throwing on a non-zero exit.
 * The error names the step by `label` (default: the command and its first
 * argument) and never echoes the command line: the token is in the clone URL.
 * `allowFailure` returns '' instead of throwing, for probes.
 */
function sh(
  command: string,
  args: string[],
  options: { cwd?: string; env?: NodeJS.ProcessEnv; label?: string; allowFailure?: boolean } = {}
): string {
  const { label = `${command} ${args[0]}`, allowFailure = false, ...spawnOptions } = options;
  const result = spawnSync(command, args, { encoding: 'utf8', ...spawnOptions });
  if (result.status !== 0) {
    if (allowFailure) return '';
    throw new Error(`${label} failed: ${(result.stderr || result.stdout).trim()}`);
  }
  return result.stdout.trim();
}

/** The install repository's marketplace for one extension. */
export function installMarketplace(name: string): Marketplace {
  const core = readJson<Marketplace>(CORE_MARKETPLACE);
  const plugin = pluginNameOf(name);
  const coreEntry = core.plugins.find((entry) => entry.name === plugin);
  if (!coreEntry) {
    throw new Error(`${path.relative(REPO_ROOT, CORE_MARKETPLACE)} has no ${plugin} entry`);
  }
  return {
    name: `formio-${name}`,
    owner: core.owner,
    allowCrossMarketplaceDependenciesOn: [CORE_MARKETPLACE_NAME],
    plugins: [
      {
        name: plugin,
        description: coreEntry.description,
        source: `./${SYNCED_DIR}`,
        dependencies: [{ name: CORE_PLUGIN, marketplace: CORE_MARKETPLACE_NAME }],
      },
    ],
  };
}

/** Writes the tarball's tree and the marketplace into a checkout. */
export function applySync(options: { name: string; tarball: string; checkout: string }): void {
  const { name, tarball, checkout } = options;
  const unpacked = fs.mkdtempSync(path.join(os.tmpdir(), 'extension-tarball-'));
  try {
    sh('tar', ['-xzf', tarball, '-C', unpacked]);
    const tree = path.join(unpacked, 'package');
    if (!fs.existsSync(path.join(tree, '.claude-plugin/plugin.json'))) {
      throw new Error(`${tarball} holds no plugin: package/.claude-plugin/plugin.json is missing`);
    }
    const target = path.join(checkout, SYNCED_DIR);
    fs.rmSync(target, { recursive: true, force: true });
    fs.cpSync(tree, target, { recursive: true });
  } finally {
    fs.rmSync(unpacked, { recursive: true, force: true });
  }
  const marketplace = path.join(checkout, '.claude-plugin/marketplace.json');
  fs.mkdirSync(path.dirname(marketplace), { recursive: true });
  fs.writeFileSync(marketplace, `${JSON.stringify(installMarketplace(name), null, 2)}\n`, 'utf8');
}

function downloadPublished(packageName: string, version: string, into: string): string {
  const packed = sh('npm', [
    'pack',
    `${packageName}@${version}`,
    '--pack-destination',
    into,
    '--json',
  ]);
  const [{ filename }] = JSON.parse(packed) as Array<{ filename: string }>;
  return path.join(into, filename);
}

/** The tree the install repository's sync branch holds, or '' when there is no such branch. */
function remoteBranchTree(work: string, branch: string): string {
  const exists = sh('git', ['ls-remote', '--exit-code', '--heads', 'origin', branch], {
    cwd: work,
    allowFailure: true,
  });
  if (exists === '') return '';
  sh('git', ['fetch', '--depth=1', 'origin', branch], { cwd: work });
  return sh('git', ['rev-parse', 'FETCH_HEAD^{tree}'], { cwd: work });
}

/** Clones the install repository, applies the sync, and opens or updates its pull request. */
function syncThroughPullRequest(options: {
  name: string;
  tarball: string;
  repository: string;
  version: string;
  token: string;
}): void {
  const { name, tarball, repository, version, token } = options;
  const branch = `formio-ai-sync/${name}`;
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'install-repo-'));
  const env = { ...process.env, GH_TOKEN: token };
  try {
    sh('git', [
      'clone',
      '--depth=1',
      `https://x-access-token:${token}@github.com/${repository}.git`,
      work,
    ]);
    const base = sh('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: work });
    sh('git', ['checkout', '-B', branch], { cwd: work });
    applySync({ name, tarball, checkout: work });
    sh('git', ['add', '--all', SYNCED_DIR, '.claude-plugin/marketplace.json'], { cwd: work });
    if (sh('git', ['status', '--porcelain'], { cwd: work }) === '') {
      console.log(`✓ ${repository} already carries ${pluginNameOf(name)} ${version}`);
      return;
    }
    const title = `Sync ${pluginNameOf(name)} ${version} from formio/ai`;
    sh(
      'git',
      [
        '-c',
        'user.name=formio-ai release',
        '-c',
        'user.email=support@form.io',
        'commit',
        '-m',
        title,
      ],
      { cwd: work, label: 'git commit' }
    );
    // The release runs this on every publishing push to main, so most runs find
    // the sync branch already holding this exact tree. Pushing it again would
    // rewrite the pull request for nothing; only a different tree is pushed.
    const changed =
      remoteBranchTree(work, branch) !== sh('git', ['rev-parse', 'HEAD^{tree}'], { cwd: work });
    if (changed) {
      // One branch per extension, force-pushed: each release updates the same
      // pull request rather than stacking a new one beside it.
      sh('git', ['push', '--force', 'origin', branch], { cwd: work });
    }
    const open = sh(
      'gh',
      ['pr', 'list', '--repo', repository, '--head', branch, '--state', 'open', '--json', 'number'],
      { env }
    );
    const body =
      `Replaces \`${SYNCED_DIR}/\` with the published \`${extensionPackage(extensionDir(name)).name}@${version}\` ` +
      'tarball and writes `.claude-plugin/marketplace.json`. Generated by the formio/ai release; ' +
      'change the extension in formio/ai, not here.';
    if ((JSON.parse(open) as unknown[]).length > 0) {
      if (!changed) {
        console.log(`✓ the open sync pull request on ${repository} already carries ${version}`);
        return;
      }
      sh('gh', ['pr', 'edit', branch, '--repo', repository, '--title', title, '--body', body], {
        env,
      });
      console.log(`✓ updated the sync pull request on ${repository}`);
    } else {
      sh(
        'gh',
        [
          'pr',
          'create',
          '--repo',
          repository,
          '--base',
          base,
          '--head',
          branch,
          '--title',
          title,
          '--body',
          body,
        ],
        { env }
      );
      console.log(`✓ opened the sync pull request on ${repository}`);
    }
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}

if (process.argv[1] && __filename === path.resolve(process.argv[1])) {
  const args = process.argv.slice(2);
  const valued = (flag: string): string | undefined =>
    args.find((arg) => arg.startsWith(`${flag}=`))?.slice(flag.length + 1);
  const unknown = args.filter(
    (arg) => arg.startsWith('-') && !arg.startsWith('--tarball=') && !arg.startsWith('--checkout=')
  );
  const [name, ...extra] = args.filter((arg) => !arg.startsWith('-'));
  if (!name || extra.length > 0 || unknown.length > 0) {
    console.error('Usage: sync-extension-repo <name> [--tarball=<file>] [--checkout=<dir>]');
    process.exit(1);
  }

  try {
    const pkg = extensionPackage(extensionDir(name));
    const checkout = valued('--checkout');
    const token = process.env[TOKEN_VARIABLE];
    if (checkout === undefined && !token) {
      console.log(
        `::warning::${TOKEN_VARIABLE} is not set, so ${pkg.name}@${pkg.version} was not synced to its install repository. ` +
          'npm and the formio marketplace already serve it; re-run the sync once the secret exists.'
      );
      process.exit(0);
    }

    const downloads = fs.mkdtempSync(path.join(os.tmpdir(), 'extension-download-'));
    try {
      const tarball = valued('--tarball') ?? downloadPublished(pkg.name, pkg.version, downloads);
      if (checkout !== undefined) {
        applySync({ name, tarball, checkout });
        console.log(`✓ synced ${pkg.name}@${pkg.version} into ${checkout}`);
      } else {
        const repository = pkg.formioExtension?.installRepository;
        if (!repository) {
          throw new Error(`${pkg.name} names no formioExtension.installRepository`);
        }
        syncThroughPullRequest({
          name,
          tarball,
          repository,
          version: pkg.version,
          token: token as string,
        });
      }
    } finally {
      fs.rmSync(downloads, { recursive: true, force: true });
    }
  } catch (err) {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  }
}
