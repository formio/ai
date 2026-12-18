// `pnpm build:extension <name>` — builds dist/extensions/<name>/, the tree
// `@formio/ai-<name>` publishes from (its package.json's publishConfig.directory)
// and the tree the release syncs to the extension's install repository.
//
// Like the plugin build, it verifies the source rather than repairing it: the
// manifests' versions and the core marketplace's pin are written by
// `pnpm sync:versions` alone, so a drift here fails and names that command.
//
// `--source=<dir>`, `--out=<dir>` and `--marketplace=<file>` replace the three
// inputs, so the failure cases can be exercised on a scratch copy.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CORE_MARKETPLACE,
  EXTENSION_MANIFESTS,
  REPO_ROOT,
  describeMissingEntries,
  describeStalePins,
  extensionDir,
  extensionPackage,
  findMissingMarketplaceEntries,
  findStaleMarketplacePins,
  pluginNameOf,
  readJson,
} from './extensions.js';

const __filename = fileURLToPath(import.meta.url);

// pnpm installs nothing for an extension today, but it is a workspace package,
// so node_modules may appear; a consumer never needs it.
const NOT_SHIPPED = new Set(['node_modules', '__pycache__']);

export interface BuildExtensionOptions {
  name: string;
  sourceDir?: string;
  outDir?: string;
  marketplacePath?: string;
}

/** Throws, naming every problem, unless the source is fit to build. */
export function assertExtensionSource(options: Required<BuildExtensionOptions>): void {
  const { name, sourceDir, marketplacePath } = options;
  const pkg = extensionPackage(sourceDir);
  const relative = (file: string) => path.relative(REPO_ROOT, file);

  const missing = EXTENSION_MANIFESTS.map((manifest) => path.join(sourceDir, manifest)).filter(
    (file) => !fs.existsSync(file)
  );
  if (missing.length > 0) {
    throw new Error(`Expected manifests are missing: ${missing.map(relative).join(', ')}`);
  }

  const problems = EXTENSION_MANIFESTS.flatMap((manifest) => {
    const file = path.join(sourceDir, manifest);
    const json = readJson(file);
    return [
      ...(json.version === pkg.version
        ? []
        : [
            `${relative(file)} has version ${JSON.stringify(json.version)}, package.json has ${pkg.version} — run \`pnpm sync:versions\``,
          ]),
      ...(json.name === pluginNameOf(name)
        ? []
        : [`${relative(file)} is named ${JSON.stringify(json.name)}, not ${pluginNameOf(name)}`]),
      // The core plugin is the one MCP server; an extension that brought its own
      // would start a second copy beside it.
      ...('mcpServers' in json
        ? [`${relative(file)} declares mcpServers — an extension uses the core plugin's server`]
        : []),
    ];
  });
  if (fs.existsSync(path.join(sourceDir, 'mcp.json'))) {
    problems.push(`${relative(path.join(sourceDir, 'mcp.json'))} declares an MCP server`);
  }

  const missingEntries = findMissingMarketplaceEntries(marketplacePath, [pkg]);
  if (missingEntries.length > 0) {
    problems.push(
      `${describeMissingEntries(missingEntries, marketplacePath)} — add a ${pluginNameOf(name)} entry with an npm source`
    );
  }

  const stalePins = findStaleMarketplacePins(marketplacePath, [pkg]);
  if (stalePins.length > 0) {
    problems.push(`${describeStalePins(stalePins, marketplacePath)} — run \`pnpm sync:versions\``);
  }

  if (problems.length > 0) {
    throw new Error(`Cannot build extension ${name}:\n  ${problems.join('\n  ')}`);
  }
}

export function buildExtension(options: BuildExtensionOptions): string {
  const resolved: Required<BuildExtensionOptions> = {
    name: options.name,
    sourceDir: options.sourceDir ?? extensionDir(options.name),
    outDir: options.outDir ?? path.join(REPO_ROOT, 'dist/extensions', options.name),
    marketplacePath: options.marketplacePath ?? CORE_MARKETPLACE,
  };
  if (!fs.existsSync(path.join(resolved.sourceDir, 'package.json'))) {
    throw new Error(`No extension at ${path.relative(REPO_ROOT, resolved.sourceDir)}/`);
  }
  assertExtensionSource(resolved);

  const { version } = extensionPackage(resolved.sourceDir);
  fs.rmSync(resolved.outDir, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(resolved.outDir), { recursive: true });
  fs.cpSync(resolved.sourceDir, resolved.outDir, {
    recursive: true,
    filter: (src) => !NOT_SHIPPED.has(path.basename(src)),
  });
  // Already equal after the check above; stamped anyway so the built tree never
  // depends on that check staying in front of the copy.
  for (const manifest of EXTENSION_MANIFESTS) {
    const file = path.join(resolved.outDir, manifest);
    fs.writeFileSync(file, `${JSON.stringify({ ...readJson(file), version }, null, 2)}\n`);
  }
  return resolved.outDir;
}

if (process.argv[1] && __filename === path.resolve(process.argv[1])) {
  const args = process.argv.slice(2);
  const valued = (flag: string): string | undefined =>
    args.find((arg) => arg.startsWith(`${flag}=`))?.slice(flag.length + 1);
  const known = ['--source=', '--out=', '--marketplace='];
  const unknown = args.filter(
    (arg) => arg.startsWith('-') && !known.some((flag) => arg.startsWith(flag))
  );
  const [name, ...extra] = args.filter((arg) => !arg.startsWith('-'));
  if (!name || extra.length > 0 || unknown.length > 0) {
    console.error(
      'Usage: build-extension <name> [--source=<dir>] [--out=<dir>] [--marketplace=<file>]'
    );
    process.exit(1);
  }
  try {
    const out = buildExtension({
      name,
      sourceDir: valued('--source'),
      outDir: valued('--out'),
      marketplacePath: valued('--marketplace'),
    });
    console.log(`✓ built ${path.relative(REPO_ROOT, out) || out}`);
  } catch (err) {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  }
}
