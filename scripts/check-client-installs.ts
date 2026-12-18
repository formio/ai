// What each client would install from this repository.
//
// For every supported client this reads the client's marketplace index at the
// repository root, resolves each entry to its plugin directory, loads the
// manifest that client prefers there, and reports the skills directory and the
// `formio-mcp` server declaration it would load. It launches no client — the
// installs themselves are verified by hand — but it fails, naming the client
// and the plugin, on anything a client would find missing.
//
//   pnpm check:clients [--json] [--root=<dir>] [--plugin=<name>=<dir> ...]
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

interface ServerEntry {
  command?: unknown;
  args?: unknown;
}

function readJson(file: string): Json | undefined {
  return fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as Json) : undefined;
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
      .find((dir) => readJson(path.join(dir, 'package.json'))?.name === source.package);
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

function serversOf(
  layout: ClientLayout,
  manifest: Json,
  directory: string
): Record<string, ServerEntry> {
  const declared =
    layout.servers === 'manifest'
      ? manifest.mcpServers
      : readJson(path.join(directory, 'mcp.json'))?.mcpServers;
  return (declared ?? {}) as Record<string, ServerEntry>;
}

function resolveEntry(
  client: Client,
  entry: IndexEntry,
  options: CheckOptions
): { install?: ResolvedInstall; problems: string[] } {
  const layout = CLIENTS[client];
  const label = `${client}: ${entry.name}`;
  const directory = options.directories?.[entry.name] ?? directoryOf(entry, options.root);
  if (!directory || !fs.existsSync(directory)) {
    return { problems: [`${label} — ${layout.index} names no plugin directory that exists`] };
  }

  const manifest = readJson(path.join(directory, layout.manifest));
  if (!manifest) return { problems: [`${label} — ${layout.manifest} is missing`] };

  const problems: string[] = [];
  if (manifest.name !== entry.name) {
    problems.push(`${label} — ${layout.manifest} declares name ${JSON.stringify(manifest.name)}`);
  }

  const skillsPath = typeof manifest.skills === 'string' ? manifest.skills : 'skills';
  const skills = skillsIn(path.join(directory, skillsPath));
  if (skills.length === 0) problems.push(`${label} — no skills under ${skillsPath}/`);

  const servers = serversOf(layout, manifest, directory);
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
  return {
    install: { client, plugin: entry.name, manifest: layout.manifest, skills, server },
    problems,
  };
}

export function checkClientInstalls(options: CheckOptions): ClientInstallReport {
  return (Object.keys(CLIENTS) as Client[]).reduce<ClientInstallReport>(
    (report, client) => {
      const index = readJson(path.join(options.root, CLIENTS[client].index));
      if (!index) {
        return {
          ...report,
          problems: [...report.problems, `${client}: ${CLIENTS[client].index} is missing`],
        };
      }
      const resolved = ((index.plugins ?? []) as IndexEntry[]).map((entry) =>
        resolveEntry(client, entry, options)
      );
      return {
        installs: [...report.installs, ...resolved.flatMap((r) => (r.install ? [r.install] : []))],
        problems: [...report.problems, ...resolved.flatMap((r) => r.problems)],
      };
    },
    { installs: [], problems: [] }
  );
}

function parseArgs(argv: readonly string[]): CheckOptions & { json: boolean } {
  const value = (flag: string) =>
    argv.filter((arg) => arg.startsWith(`${flag}=`)).map((arg) => arg.slice(flag.length + 1));
  const directories = Object.fromEntries(
    value('--plugin').map((pair) => {
      const at = pair.indexOf('=');
      return [pair.slice(0, at), path.resolve(pair.slice(at + 1))];
    })
  );
  return {
    root: path.resolve(value('--root')[0] ?? REPO_ROOT),
    directories,
    json: argv.includes('--json'),
  };
}

function main() {
  const { json, ...options } = parseArgs(process.argv.slice(2));
  const report = checkClientInstalls(options);
  if (json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    for (const install of report.installs) {
      const server = install.server
        ? `${install.server.command} ${install.server.args.join(' ')}`
        : 'no server';
      console.log(
        `✓ ${install.client}: ${install.plugin} — ${install.manifest}, ${install.skills.length} skill(s), ${server}`
      );
    }
    for (const problem of report.problems) console.error(`✗ ${problem}`);
  }
  process.exit(report.problems.length === 0 ? 0 : 1);
}

if (process.argv[1] && __filename === path.resolve(process.argv[1])) main();
