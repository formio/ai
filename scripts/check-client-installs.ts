// What each client would install from this repository.
//
// For every supported client this reads the client's marketplace index at the
// repository root, resolves each entry to its plugin directory, loads the
// manifest that client prefers there, and reports the skills directory and the
// `formio-mcp` server declaration it would load. It launches no client, but it
// fails, naming the client and the plugin, on anything a client would find
// missing.
//
//   pnpm check:clients [--json] [--root <dir>] [--plugin <name>=<dir> ...]
//
// `--root` checks another repository tree; `--plugin` maps a plugin name to a
// directory other than the one its index entry names, which is how the built
// `dist/` trees are checked.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const REPO_ROOT = path.resolve(path.dirname(__filename), '..');
const CORE_PLUGIN = 'formio-ai';
const SERVER_NAME = 'formio-mcp';

export type Client = 'claude-code' | 'cursor' | 'codex' | 'copilot';

interface ClientLayout {
  index: string;
  manifest: string;
  // Where the client finds the MCP server: inline in its manifest, or in the
  // Agent Plugins `mcp.json` beside the root manifest.
  servers: 'manifest' | 'mcp.json';
}

// Codex and Copilot (the CLI and VS Code) prefer the Agent Plugins root
// manifest over their own vendor manifests.
export const CLIENTS: Record<Client, ClientLayout> = {
  'claude-code': {
    index: '.claude-plugin/marketplace.json',
    manifest: '.claude-plugin/plugin.json',
    servers: 'manifest',
  },
  cursor: {
    index: '.cursor-plugin/marketplace.json',
    manifest: '.cursor-plugin/plugin.json',
    servers: 'manifest',
  },
  codex: {
    index: '.agents/plugins/marketplace.json',
    manifest: 'plugin.json',
    servers: 'mcp.json',
  },
  copilot: {
    index: '.github/plugin/marketplace.json',
    manifest: 'plugin.json',
    servers: 'mcp.json',
  },
};

export interface ResolvedInstall {
  client: Client;
  plugin: string;
  manifest: string;
  // `npm`: the client installs the published package; the check read the local
  // directory that package is published from, and the pin is
  // `pnpm sync:versions --check`'s to verify.
  source: 'path' | 'npm';
  skills: string[];
  server: { command: string; args: string[] } | null;
}

export interface ClientInstallReport {
  installs: ResolvedInstall[];
  problems: string[];
}

export interface CheckOptions {
  root: string;
  // Plugin name → directory, overriding where the index entry points.
  directories?: Record<string, string>;
}

type Json = Record<string, unknown>;

interface IndexEntry {
  name: string;
  source: unknown;
}

function isIndexEntry(value: unknown): value is IndexEntry {
  return (
    value !== null &&
    typeof value === 'object' &&
    typeof (value as { name?: unknown }).name === 'string'
  );
}

const isNpmSource = (entry: IndexEntry): boolean =>
  typeof entry.source === 'object' &&
  entry.source !== null &&
  (entry.source as { source?: unknown }).source === 'npm';

// An argument a client expands to the plugin's own directory names a file the
// plugin must carry: `${CLAUDE_PLUGIN_ROOT}/server/stdio.js`, for example.
const PLUGIN_ROOT_ARG = /^\$\{[A-Z_]*PLUGIN_ROOT\}\/(.+)$/;

function missingLaunchFiles(options: { args: string[]; directory: string }): string[] {
  return options.args
    .map((arg) => PLUGIN_ROOT_ARG.exec(arg)?.[1])
    .filter((relative): relative is string => relative !== undefined)
    .filter((relative) => !fs.existsSync(path.join(options.directory, relative)));
}

interface ServerEntry {
  command?: unknown;
  args?: unknown;
}

// A file that does not exist reads as `missing`; one that is not a JSON object
// reads as `invalid`, so a broken file is reported rather than crashing the run.
type JsonRead = { kind: 'ok'; value: Json } | { kind: 'missing' } | { kind: 'invalid' };

function readJson(file: string): JsonRead {
  if (!fs.existsSync(file)) return { kind: 'missing' };
  try {
    const value: unknown = JSON.parse(fs.readFileSync(file, 'utf8'));
    return value !== null && typeof value === 'object' && !Array.isArray(value)
      ? { kind: 'ok', value: value as Json }
      : { kind: 'invalid' };
  } catch {
    return { kind: 'invalid' };
  }
}

function jsonOrUndefined(file: string): Json | undefined {
  const read = readJson(file);
  return read.kind === 'ok' ? read.value : undefined;
}

// A path source is a string or Codex's `{ source: 'local', path }`; an npm
// source resolves to the plugin directory whose package.json names that package.
function directoryOf(entry: IndexEntry, root: string): string | undefined {
  const source = entry.source as { source?: string; path?: string; package?: string } | string;
  if (typeof source === 'string') return path.resolve(root, source);
  if (source?.source === 'local' && source.path) return path.resolve(root, source.path);
  if (source?.source === 'npm') {
    const pluginsRoot = path.join(root, 'plugins');
    if (!fs.existsSync(pluginsRoot)) return undefined;
    return fs
      .readdirSync(pluginsRoot)
      .map((dir) => path.join(pluginsRoot, dir))
      .find((dir) => jsonOrUndefined(path.join(dir, 'package.json'))?.name === source.package);
  }
  return undefined;
}

function skillsIn(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(dir, entry.name, 'SKILL.md')))
    .map((entry) => entry.name)
    .sort();
}

// A server file holds `{ mcpServers: {...} }` or the bare server map.
function serversInFile(file: string): Record<string, ServerEntry> {
  const json = jsonOrUndefined(file);
  const servers = json && 'mcpServers' in json ? json.mcpServers : json;
  return servers !== null && typeof servers === 'object' && !Array.isArray(servers)
    ? (servers as Record<string, ServerEntry>)
    : {};
}

// The servers a client would start for a plugin. Claude Code and Cursor read
// the manifest's `mcpServers` — inline, or a path to a server file — and the
// plugin root's `.mcp.json`; Codex and Copilot read the Agent Plugins `mcp.json`.
function serversOf(options: {
  layout: ClientLayout;
  manifest: Json;
  directory: string;
}): Record<string, ServerEntry> {
  const { layout, manifest, directory } = options;
  if (layout.servers === 'mcp.json') return serversInFile(path.join(directory, 'mcp.json'));
  const declared = manifest.mcpServers;
  const inline =
    typeof declared === 'string'
      ? serversInFile(path.resolve(directory, declared))
      : declared !== null && typeof declared === 'object' && !Array.isArray(declared)
        ? (declared as Record<string, ServerEntry>)
        : {};
  return { ...serversInFile(path.join(directory, '.mcp.json')), ...inline };
}

function resolveEntry(options: { client: Client; entry: IndexEntry; check: CheckOptions }): {
  install?: ResolvedInstall;
  problems: string[];
} {
  const { client, entry, check } = options;
  const layout = CLIENTS[client];
  const label = `${client}: ${entry.name}`;
  const directory = check.directories?.[entry.name] ?? directoryOf(entry, check.root);
  if (!directory || !fs.existsSync(directory)) {
    return { problems: [`${label} — ${layout.index} names no plugin directory that exists`] };
  }

  const read = readJson(path.join(directory, layout.manifest));
  if (read.kind === 'missing') return { problems: [`${label} — ${layout.manifest} is missing`] };
  if (read.kind === 'invalid') {
    return { problems: [`${label} — ${layout.manifest} is not a valid JSON object`] };
  }
  const manifest = read.value;

  const problems: string[] = [];
  if (manifest.name !== entry.name) {
    problems.push(`${label} — ${layout.manifest} declares name ${JSON.stringify(manifest.name)}`);
  }

  const skillsPath = typeof manifest.skills === 'string' ? manifest.skills : 'skills';
  const skills = skillsIn(path.join(directory, skillsPath));
  if (skills.length === 0) problems.push(`${label} — no skills under ${skillsPath}/`);

  const servers = serversOf({ layout, manifest, directory });
  const declared = servers[SERVER_NAME];
  if (entry.name === CORE_PLUGIN && typeof declared?.command !== 'string') {
    problems.push(`${label} — declares no ${SERVER_NAME} server`);
  }
  if (entry.name !== CORE_PLUGIN && Object.keys(servers).length > 0) {
    problems.push(`${label} — an extension declares a server; it uses the core plugin's`);
  }

  const server =
    typeof declared?.command === 'string'
      ? {
          command: declared.command,
          args: Array.isArray(declared.args) ? declared.args.map(String) : [],
        }
      : null;
  for (const missing of missingLaunchFiles({ args: server?.args ?? [], directory })) {
    problems.push(`${label} — ${SERVER_NAME} launches ${missing}, which the plugin does not have`);
  }
  return {
    install: {
      client,
      plugin: entry.name,
      manifest: layout.manifest,
      source: isNpmSource(entry) ? 'npm' : 'path',
      skills,
      server,
    },
    problems,
  };
}

function entriesOf(options: {
  client: Client;
  root: string;
}): { entries: IndexEntry[]; problem?: undefined } | { entries?: undefined; problem: string } {
  const { client, root } = options;
  const index = CLIENTS[client].index;
  const read = readJson(path.join(root, index));
  if (read.kind === 'missing') return { problem: `${client}: ${index} is missing` };
  if (read.kind === 'invalid') return { problem: `${client}: ${index} is not a valid JSON object` };
  const plugins: unknown = read.value.plugins;
  if (!Array.isArray(plugins)) return { problem: `${client}: ${index} has no plugins list` };
  const entries = (plugins as unknown[]).filter(isIndexEntry);
  if (entries.length !== plugins.length) {
    return { problem: `${client}: ${index} has a plugins entry with no name` };
  }
  return { entries };
}

export function checkClientInstalls(options: CheckOptions): ClientInstallReport {
  return (Object.keys(CLIENTS) as Client[]).reduce<ClientInstallReport>(
    (report, client) => {
      const { entries, problem } = entriesOf({ client, root: options.root });
      if (!entries) return { ...report, problems: [...report.problems, problem] };
      const resolved = entries.map((entry) => resolveEntry({ client, entry, check: options }));
      return {
        installs: [...report.installs, ...resolved.flatMap((r) => (r.install ? [r.install] : []))],
        problems: [...report.problems, ...resolved.flatMap((r) => r.problems)],
      };
    },
    { installs: [], problems: [] }
  );
}

class UsageError extends Error {}

// `--root` and `--plugin` take their value after `=` or as the next argument.
function parseArgs(argv: readonly string[]): CheckOptions & { json: boolean } {
  const parsed = argv.reduce<{ json: boolean; roots: string[]; plugins: string[]; skip: boolean }>(
    (acc, arg, i) => {
      if (acc.skip) return { ...acc, skip: false };
      if (arg === '--json') return { ...acc, json: true };
      const match = /^--(root|plugin)(?:=(.*))?$/.exec(arg);
      if (!match) throw new UsageError(`unknown argument ${arg}`);
      const inline = match[2];
      const value = inline ?? argv[i + 1];
      if (value === undefined || value === '') throw new UsageError(`--${match[1]} needs a value`);
      const key = match[1] === 'root' ? 'roots' : 'plugins';
      return { ...acc, [key]: [...acc[key], value], skip: inline === undefined };
    },
    { json: false, roots: [], plugins: [], skip: false }
  );
  const directories = Object.fromEntries(
    parsed.plugins.map((pair) => {
      const at = pair.indexOf('=');
      if (at <= 0 || at === pair.length - 1) {
        throw new UsageError(`--plugin takes <name>=<dir>, got ${pair}`);
      }
      return [pair.slice(0, at), path.resolve(pair.slice(at + 1))];
    })
  );
  if (parsed.roots.length > 1) throw new UsageError('--root given more than once');
  return {
    root: path.resolve(parsed.roots[0] ?? REPO_ROOT),
    directories,
    json: parsed.json,
  };
}

function parseArgsOrExit(argv: readonly string[]): CheckOptions & { json: boolean } {
  try {
    return parseArgs(argv);
  } catch (error) {
    if (!(error instanceof UsageError)) throw error;
    console.error(`check:clients: ${error.message}`);
    console.error('usage: pnpm check:clients [--json] [--root <dir>] [--plugin <name>=<dir> ...]');
    process.exit(2);
  }
}

function main() {
  const { json, ...options } = parseArgsOrExit(process.argv.slice(2));
  const report = checkClientInstalls(options);
  if (json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    for (const install of report.installs) {
      const server = install.server
        ? `${install.server.command} ${install.server.args.join(' ')}`
        : 'no server';
      const from = install.source === 'npm' ? ' (npm entry, checked against its local source)' : '';
      console.log(
        `✓ ${install.client}: ${install.plugin}${from} — ${install.manifest}, ${install.skills.length} skill(s), ${server}`
      );
    }
    for (const problem of report.problems) console.error(`✗ ${problem}`);
  }
  process.exit(report.problems.length === 0 ? 0 : 1);
}

if (process.argv[1] && __filename === path.resolve(process.argv[1])) main();
