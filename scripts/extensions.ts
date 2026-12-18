// What the release tooling knows about extensions, in one place.
//
// An extension is a directory plugins/formio-ai-<name>/ holding a package.json:
// the npm package `@formio/ai-<name>`, published from its built tree, and the
// plugin `formio-ai-<name>` declared by three client manifests. `<name>` — the
// short name `pnpm build:extension` and `pnpm sync:extension` take — is the
// directory name without its `formio-ai-` prefix. The core marketplace
// lists it with an `npm` source pinned to that package's version, and the
// package's `formioExtension.installRepository` names the public repository its
// published tree is synced to.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
export const REPO_ROOT = path.resolve(path.dirname(__filename), '..');
export const PLUGINS_ROOT = path.join(REPO_ROOT, 'plugins');
const EXTENSION_DIRECTORY_PREFIX = 'formio-ai-';
export const CORE_MARKETPLACE = path.join(REPO_ROOT, '.claude-plugin/marketplace.json');

/** The three client manifests, relative to a plugin directory. */
export const EXTENSION_MANIFESTS = [
  '.claude-plugin/plugin.json',
  '.cursor-plugin/plugin.json',
  'plugin.json',
] as const;

export interface ExtensionPackage {
  name: string;
  version: string;
  formioExtension?: { installRepository?: string };
}

export function readJson<T = Record<string, unknown>>(file: string): T {
  return JSON.parse(fs.readFileSync(file, 'utf8')) as T;
}

/** Every extension's short name (`uag`), sorted. */
export function extensionNames(root: string = PLUGINS_ROOT): string[] {
  if (!fs.existsSync(root)) return [];
  return fs
    .readdirSync(root)
    .filter(
      (dir) =>
        dir.startsWith(EXTENSION_DIRECTORY_PREFIX) &&
        fs.existsSync(path.join(root, dir, 'package.json'))
    )
    .map((dir) => dir.slice(EXTENSION_DIRECTORY_PREFIX.length))
    .sort();
}

export function extensionDir(name: string): string {
  return path.join(PLUGINS_ROOT, `${EXTENSION_DIRECTORY_PREFIX}${name}`);
}

export function extensionPackage(sourceDir: string): ExtensionPackage {
  return readJson<ExtensionPackage>(path.join(sourceDir, 'package.json'));
}

/** The plugin name an extension's manifests and marketplace entries use. */
export function pluginNameOf(name: string): string {
  return `formio-ai-${name}`;
}

export interface MarketplaceEntry {
  name: string;
  source: string | { source: string; package?: string; version?: string };
  [key: string]: unknown;
}

export interface Marketplace {
  plugins: MarketplaceEntry[];
  [key: string]: unknown;
}

export interface StalePin {
  entry: string;
  pinned: unknown;
  expected: string;
}

/**
 * Marketplace entries that install an extension from npm and pin a version other
 * than the extension's package.json. An entry for a package that is not an
 * extension here is not this check's business.
 */
export function findStaleMarketplacePins(
  marketplacePath: string = CORE_MARKETPLACE,
  packages: readonly ExtensionPackage[] = extensionNames().map((name) =>
    extensionPackage(extensionDir(name))
  )
): StalePin[] {
  const versions = new Map(packages.map((pkg) => [pkg.name, pkg.version]));
  return readJson<Marketplace>(marketplacePath).plugins.flatMap((entry) => {
    const source = entry.source;
    if (typeof source !== 'object' || source.source !== 'npm' || !source.package) return [];
    const expected = versions.get(source.package);
    if (expected === undefined || source.version === expected) return [];
    return [{ entry: entry.name, pinned: source.version, expected }];
  });
}

/**
 * Extension packages that no `npm` entry in the marketplace installs. An
 * extension without one publishes to npm and is installable from no marketplace.
 */
export function findMissingMarketplaceEntries(
  marketplacePath: string = CORE_MARKETPLACE,
  packages: readonly ExtensionPackage[] = extensionNames().map((name) =>
    extensionPackage(extensionDir(name))
  )
): string[] {
  const listed = new Set(
    readJson<Marketplace>(marketplacePath).plugins.flatMap((entry) =>
      typeof entry.source === 'object' && entry.source.source === 'npm' && entry.source.package
        ? [entry.source.package]
        : []
    )
  );
  return packages.map((pkg) => pkg.name).filter((name) => !listed.has(name));
}

export function describeMissingEntries(
  missing: readonly string[],
  marketplacePath: string
): string {
  return missing
    .map((name) => `${path.relative(REPO_ROOT, marketplacePath)} has no npm entry for ${name}`)
    .join('; ');
}

/** The marketplace with every extension pin set to its package version. */
export function withSyncedPins(
  marketplace: Marketplace,
  packages: readonly ExtensionPackage[]
): Marketplace {
  const versions = new Map(packages.map((pkg) => [pkg.name, pkg.version]));
  return {
    ...marketplace,
    plugins: marketplace.plugins.map((entry) => {
      const source = entry.source;
      if (typeof source !== 'object' || source.source !== 'npm' || !source.package) return entry;
      const version = versions.get(source.package);
      return version === undefined ? entry : { ...entry, source: { ...source, version } };
    }),
  };
}

export function describeStalePins(stale: readonly StalePin[], marketplacePath: string): string {
  return stale
    .map(
      (pin) =>
        `${path.relative(REPO_ROOT, marketplacePath)} entry ${pin.entry} pins ${JSON.stringify(pin.pinned)}, package is ${pin.expected}`
    )
    .join('; ');
}
