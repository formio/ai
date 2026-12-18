// One version, four files. `plugins/formio-ai/package.json` is the source of truth (it is
// what changesets bumps); the three client manifests carry a copy because
// `.claude-plugin/marketplace.json` installs the plugin from `./plugins/formio-ai` — the
// repository tree, where the build's dist/ output never exists. A manifest with
// no version there is what a client displays and keys updates on.
//
// Written by `pnpm changeset:version` alone, so the release PR carries the
// synced manifests. The plugin build only *verifies* — a build is a read of the
// source tree, and `prepublishOnly` runs it, so a build that stamped versions
// would mutate committed manifests during a release and after any hand-edit of
// plugins/formio-ai/package.json. `pnpm sync:versions --check` is that verification on its
// own. plugin-manifests.test.ts fails when the four disagree.
//
// Each extension under plugins/formio-ai-<name>/ follows the same rule with its own
// package.json, and the core marketplace's `npm` entry for it pins that version
// (extension-release.test.ts). With no file arguments this script covers all of
// them; `--marketplace=<file>` limits it to one marketplace's pins. Every
// extension must have an `npm` entry in that marketplace: a missing one fails
// the check and the write alike. An explicit manifest path is versioned by the
// package.json of the plugin it belongs to.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { format, resolveConfig } from 'prettier';
import {
  CORE_MARKETPLACE,
  EXTENSION_MANIFESTS,
  describeMissingEntries,
  describeStalePins,
  extensionDir,
  extensionNames,
  extensionPackage,
  findMissingMarketplaceEntries,
  findStaleMarketplacePins,
  readJson,
  withSyncedPins,
  type ExtensionPackage,
  type Marketplace,
} from './extensions.js';

const __filename = fileURLToPath(import.meta.url);
const REPO_ROOT = path.resolve(path.dirname(__filename), '..');
const PLUGIN_SRC = path.join(REPO_ROOT, 'plugins/formio-ai');
const PACKAGE_JSON = path.join(PLUGIN_SRC, 'package.json');

export const SOURCE_MANIFESTS = [
  path.join(PLUGIN_SRC, '.claude-plugin/plugin.json'),
  path.join(PLUGIN_SRC, '.cursor-plugin/plugin.json'),
  path.join(PLUGIN_SRC, 'plugin.json'),
];

function pluginVersion(): string {
  return (JSON.parse(fs.readFileSync(PACKAGE_JSON, 'utf8')) as { version: string }).version;
}

/**
 * Returns the manifests whose version disagrees with plugins/formio-ai/package.json,
 * without touching a byte. This is what the build calls: a build reports drift,
 * it does not repair it in committed source.
 */
export function findStaleManifestVersions(
  manifestPaths: readonly string[] = SOURCE_MANIFESTS,
  version: string = pluginVersion()
): string[] {
  return manifestPaths.filter((manifestPath) => {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as { version?: unknown };
    return manifest.version !== version;
  });
}

/**
 * Throws when any manifest's version disagrees with plugins/formio-ai/package.json, naming
 * the one command allowed to fix it. Called by the build in place of the write.
 */
export function assertSourceManifestVersionsAgree(
  manifestPaths: readonly string[] = SOURCE_MANIFESTS
): void {
  const stale = findStaleManifestVersions(manifestPaths);
  if (stale.length > 0) {
    throw new Error(
      `Manifest version drift against plugins/formio-ai/package.json (${pluginVersion()}): ` +
        `${stale.map((file) => path.relative(REPO_ROOT, file)).join(', ')}\n` +
        'Run `pnpm sync:versions` to write it — the build does not modify committed source.'
    );
  }
}

/**
 * Writes plugins/formio-ai/package.json's version into every manifest that does not already
 * carry it, and returns the paths it changed. Idempotent, so a repeat run cannot
 * dirty a clean tree.
 */
export async function syncSourceManifestVersions(
  manifestPaths: readonly string[] = SOURCE_MANIFESTS,
  version: string = pluginVersion()
): Promise<string[]> {
  const results = await Promise.all(
    manifestPaths.map(async (manifestPath) => {
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as Record<string, unknown>;
      if (manifest.version === version) {
        return undefined;
      }
      // Rewritten as a whole so key order stays as authored — `version` lands
      // wherever it already sits, or last for a manifest that never had one.
      //
      // Through Prettier, not JSON.stringify alone: none of these manifests is
      // in .prettierignore, and `changeset:version` runs this sync — so a raw
      // rewrite (which expands arrays like `keywords` one element per line)
      // lands unformatted in the release PR and turns `format:check` red on
      // every release. The local build calls this too, where the same rewrite
      // dirties committed source. Prettier is fed indented JSON rather than one
      // long line, because it keeps an object expanded only when the source had
      // a line break after its brace — compact input reflows objects that were
      // authored multi-line.
      await writeFormattedJson(manifestPath, { ...manifest, version });
      return manifestPath;
    })
  );

  return results.filter((changed): changed is string => changed !== undefined);
}

/**
 * The version a manifest path must carry: that of the plugin package it belongs
 * to. A manifest sits at a plugin's root (`plugin.json`) or one directory down
 * (`.claude-plugin/plugin.json`), so its package.json is in the same directory or
 * the one above. A path with neither — a scratch copy of a core manifest — takes
 * the core plugin's version, which is what explicit paths always meant before
 * extensions existed.
 */
export function manifestOwnerVersion(manifestPath: string): string {
  const dir = path.dirname(path.resolve(manifestPath));
  const owner = [dir, path.dirname(dir)]
    .map((candidate) => path.join(candidate, 'package.json'))
    .filter((file) => fs.existsSync(file))
    .map((file) => readJson<ExtensionPackage>(file))
    .find((pkg) => pkg.name === '@formio/ai' || pkg.name.startsWith('@formio/ai-'));
  return owner?.version ?? pluginVersion();
}

async function writeFormattedJson(file: string, value: unknown): Promise<void> {
  const options = await resolveConfig(file);
  fs.writeFileSync(
    file,
    await format(JSON.stringify(value, null, 2), { ...options, filepath: file }),
    'utf8'
  );
}

/** One extension's manifests, paired with the package.json that versions them. */
export interface ExtensionManifestSet {
  pkg: ExtensionPackage;
  manifests: string[];
}

export function extensionManifestSets(): ExtensionManifestSet[] {
  return extensionNames().map((name) => {
    const dir = extensionDir(name);
    return {
      pkg: extensionPackage(dir),
      manifests: EXTENSION_MANIFESTS.map((manifest) => path.join(dir, manifest)),
    };
  });
}

/**
 * Writes each extension's version into its pinned `npm` entry in a marketplace,
 * and reports whether the file changed.
 */
export async function syncMarketplacePins(
  marketplacePath: string = CORE_MARKETPLACE,
  packages: readonly ExtensionPackage[] = extensionManifestSets().map((set) => set.pkg)
): Promise<boolean> {
  if (findStaleMarketplacePins(marketplacePath, packages).length === 0) return false;
  await writeFormattedJson(
    marketplacePath,
    withSyncedPins(readJson<Marketplace>(marketplacePath), packages)
  );
  return true;
}

/** Every stale version the default run covers, described for a reader. */
function describeEverythingStale(marketplacePath: string): string[] {
  const plugin = findStaleManifestVersions().map(
    (file) => `${path.relative(REPO_ROOT, file)} (want ${pluginVersion()})`
  );
  const extensions = extensionManifestSets().flatMap((set) =>
    findStaleManifestVersions(set.manifests, set.pkg.version).map(
      (file) => `${path.relative(REPO_ROOT, file)} (want ${set.pkg.version})`
    )
  );
  const stalePins = findStaleMarketplacePins(marketplacePath);
  const pins = stalePins.length > 0 ? [describeStalePins(stalePins, marketplacePath)] : [];
  const missingEntries = findMissingMarketplaceEntries(marketplacePath);
  const missing =
    missingEntries.length > 0 ? [describeMissingEntries(missingEntries, marketplacePath)] : [];
  return [...plugin, ...extensions, ...pins, ...missing];
}

if (process.argv[1] && __filename === path.resolve(process.argv[1])) {
  // Explicit paths override the source manifests, so the rewrite can be
  // exercised against a scratch copy instead of the committed tree; so does
  // `--marketplace=<file>` for the extension pins. `--check` is the only other
  // recognized flag; any other is a usage error rather than a file name that
  // fails with an ENOENT explaining nothing.
  const args = process.argv.slice(2);
  const check = args.includes('--check');
  const marketplace = args
    .find((arg) => arg.startsWith('--marketplace='))
    ?.slice('--marketplace='.length);
  const targets = args.filter((arg) => !arg.startsWith('-'));
  const unknown = args.filter(
    (arg) => arg.startsWith('-') && arg !== '--check' && !arg.startsWith('--marketplace=')
  );
  if (unknown.length > 0 || (marketplace !== undefined && targets.length > 0)) {
    console.error(
      (unknown.length > 0
        ? `Unknown option(s): ${unknown.join(', ')}\n`
        : '--marketplace=<file> takes no manifest paths\n') +
        'Usage: sync-manifest-versions [--check] [--marketplace=<file> | manifest.json ...]'
    );
    process.exit(1);
  }
  // Verification writes nothing, which is what makes it safe for the build and
  // for CI: the answer is the exit code.
  if (marketplace !== undefined) {
    // A pin can be rewritten; a missing entry cannot, since only a person can
    // write its description — so it fails both the check and the write.
    const missing = findMissingMarketplaceEntries(marketplace);
    if (missing.length > 0) {
      console.error(`✗ ${describeMissingEntries(missing, marketplace)}`);
      process.exit(1);
    }
    const stale = findStaleMarketplacePins(marketplace);
    if (check) {
      if (stale.length > 0) {
        console.error(
          `✗ ${describeStalePins(stale, marketplace)}\n  Run \`pnpm sync:versions\` to write them.`
        );
        process.exit(1);
      }
      console.log('✓ extension pins match their package versions');
      process.exit(0);
    }
    const changed = await syncMarketplacePins(marketplace);
    console.log(
      changed ? `✓ synced extension pins in ${marketplace}` : '✓ extension pins already match'
    );
    process.exit(0);
  }

  if (targets.length > 0) {
    if (check) {
      const stale = targets.flatMap((file) => {
        const want = manifestOwnerVersion(file);
        if (findStaleManifestVersions([file], want).length === 0) return [];
        const { version } = JSON.parse(fs.readFileSync(file, 'utf8')) as { version?: unknown };
        return [`${path.relative(REPO_ROOT, file)}=${JSON.stringify(version)} (want ${want})`];
      });
      if (stale.length > 0) {
        console.error(
          `✗ manifest versions disagree with their package.json: ${stale.join(', ')}\n` +
            '  Run `pnpm sync:versions` to write them.'
        );
        process.exit(1);
      }
      console.log('✓ manifest versions match their package.json');
      process.exit(0);
    }
    const changed = (
      await Promise.all(
        targets.map((file) => syncSourceManifestVersions([file], manifestOwnerVersion(file)))
      )
    ).flat();
    console.log(
      changed.length === 0
        ? '✓ manifest versions already match their package.json'
        : `✓ synced manifest versions: ${changed.map((file) => path.relative(REPO_ROOT, file)).join(', ')}`
    );
    process.exit(0);
  }

  const covered = ['@formio/ai', ...extensionManifestSets().map((set) => set.pkg.name)];
  if (check) {
    const stale = describeEverythingStale(CORE_MARKETPLACE);
    if (stale.length > 0) {
      console.error(
        `✗ versions disagree with their package.json: ${stale.join(', ')}\n` +
          '  Run `pnpm sync:versions` to write them.'
      );
      process.exit(1);
    }
    console.log(`✓ manifest versions and marketplace pins match: ${covered.join(', ')}`);
    process.exit(0);
  }

  const missingEntries = findMissingMarketplaceEntries(CORE_MARKETPLACE);
  if (missingEntries.length > 0) {
    console.error(`✗ ${describeMissingEntries(missingEntries, CORE_MARKETPLACE)}`);
    process.exit(1);
  }

  const changed = [
    ...(await syncSourceManifestVersions()),
    ...(
      await Promise.all(
        extensionManifestSets().map((set) =>
          syncSourceManifestVersions(set.manifests, set.pkg.version)
        )
      )
    ).flat(),
    ...((await syncMarketplacePins()) ? [CORE_MARKETPLACE] : []),
  ];
  console.log(
    changed.length === 0
      ? `✓ manifest versions and marketplace pins already match: ${covered.join(', ')}`
      : `✓ synced: ${changed.map((file) => path.relative(REPO_ROOT, file)).join(', ')}`
  );
}
