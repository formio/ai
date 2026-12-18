// What Codex and GitHub Copilot read from every plugin directory
// (`agent-plugin-packaging` spec).
//
// Both clients prefer the vendor-neutral Agent Plugins 1.0 manifest — the root
// `plugin.json` — over their own vendor manifests, so that file, and the
// layout rules the specification sets beside it, are what a Codex or Copilot
// install actually loads. Codex and the OpenAI plugin directory read their
// listing from `extensions["com.openai"].interface`; the limits asserted here
// are the ones OpenAI's submission page documents, so a listing cannot fail
// review on length.

import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const REPO_ROOT = path.resolve(__dirname, '../../../..');
const PLUGINS_ROOT = path.join(REPO_ROOT, 'plugins');

type Json = Record<string, unknown>;

interface OpenAiInterface {
  displayName?: string;
  shortDescription?: string;
  longDescription?: string;
  developerName?: string;
  category?: string;
  capabilities?: string[];
  defaultPrompt?: string[];
  brandColor?: string;
  logo?: string;
  composerIcon?: string;
  websiteURL?: string;
  privacyPolicyURL?: string;
  termsOfServiceURL?: string;
}

const INTERFACE_FIELDS: Array<keyof OpenAiInterface> = [
  'displayName',
  'shortDescription',
  'longDescription',
  'developerName',
  'category',
  'capabilities',
  'defaultPrompt',
  'brandColor',
  'logo',
  'composerIcon',
  'websiteURL',
  'privacyPolicyURL',
  'termsOfServiceURL',
];

// The vendor manifests Codex and Copilot fall back to. The root manifest
// serves both, so a copy here would be a second file to keep in step — and
// Codex ignores `.codex-plugin/` outright once `extensions["com.openai"]` exists.
const REDUNDANT_VENDOR_MANIFESTS = [
  '.codex-plugin/plugin.json',
  '.github/plugin/plugin.json',
  '.plugin/plugin.json',
];

// Agent Plugins 1.0 §3: 1–64 of [a-z0-9.-], alphanumeric at both ends, no `--` or `..`.
const PLUGIN_NAME = /^(?!.*(--|\.\.))[a-z0-9](?:[a-z0-9.-]{0,62}[a-z0-9])?$/;

function readJson(file: string): Json {
  return JSON.parse(fs.readFileSync(file, 'utf8')) as Json;
}

function pluginDirectories(): string[] {
  return fs
    .readdirSync(PLUGINS_ROOT, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

function openAiInterface(dir: string): OpenAiInterface {
  const extensions = (readJson(path.join(PLUGINS_ROOT, dir, 'plugin.json')).extensions ??
    {}) as Record<string, { interface?: OpenAiInterface } | undefined>;
  return extensions['com.openai']?.interface ?? {};
}

// Width and height of a PNG, from its IHDR chunk.
function pngSize(file: string): { width: number; height: number } | undefined {
  const bytes = fs.readFileSync(file);
  if (bytes.subarray(1, 4).toString('ascii') !== 'PNG') return undefined;
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

function skillManifestsUnder(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return skillManifestsUnder(full);
    return entry.name === 'SKILL.md' ? [full] : [];
  });
}

describe.each(pluginDirectories())('plugins/%s — what Codex and Copilot load', (dir) => {
  const root = path.join(PLUGINS_ROOT, dir);
  const manifest = (): Json => readJson(path.join(root, 'plugin.json'));

  it('has a name the Agent Plugins specification accepts', () => {
    expect(manifest().name).toMatch(PLUGIN_NAME);
  });

  it('declares no component path in the root manifest', () => {
    expect(manifest()).not.toHaveProperty('skills');
    expect(manifest()).not.toHaveProperty('mcpServers');
  });

  it('keeps every skill exactly one level below skills/', () => {
    const misplaced = skillManifestsUnder(path.join(root, 'skills'))
      .map((file) => path.relative(root, file).split(path.sep))
      .filter((parts) => parts.length !== 3)
      .map((parts) => parts.join('/'));
    expect(misplaced).toEqual([]);
  });

  it('carries no vendor manifest the root manifest already serves', () => {
    const present = REDUNDANT_VENDOR_MANIFESTS.filter((file) =>
      fs.existsSync(path.join(root, file))
    );
    expect(present).toEqual([]);
  });

  it('declares any mcp.json at its root with only $schema and mcpServers', () => {
    const file = path.join(root, 'mcp.json');
    if (!fs.existsSync(file)) return;
    expect(Object.keys(readJson(file)).sort()).toEqual(['$schema', 'mcpServers']);
  });

  it('carries the OpenAI listing under extensions["com.openai"].interface', () => {
    const listing = openAiInterface(dir);
    const missing = INTERFACE_FIELDS.filter((field) => listing[field] === undefined);
    expect(missing).toEqual([]);
  });

  it('keeps the listing within the limits OpenAI documents', () => {
    const listing = openAiInterface(dir);
    expect(listing.displayName?.length ?? 0).toBeLessThanOrEqual(30);
    expect(listing.shortDescription?.length ?? 0).toBeLessThanOrEqual(30);
    expect(listing.longDescription?.length ?? 0).toBeLessThanOrEqual(4000);
    expect(listing.developerName?.length ?? 0).toBeLessThanOrEqual(80);
    expect(listing.category).toBeTruthy();
    expect(listing.capabilities?.length ?? 0).toBeLessThanOrEqual(20);
    expect((listing.capabilities ?? []).filter((item) => item.length > 120)).toEqual([]);
    expect(listing.defaultPrompt?.length ?? 0).toBeLessThanOrEqual(3);
    expect((listing.defaultPrompt ?? []).filter((prompt) => prompt.length > 128)).toEqual([]);
    expect(listing.brandColor).toMatch(/^#[0-9A-Fa-f]{6}$/);
  });

  it('names https:// pages for the website and its policies', () => {
    const listing = openAiInterface(dir);
    for (const url of [listing.websiteURL, listing.privacyPolicyURL, listing.termsOfServiceURL]) {
      expect(url).toMatch(/^https:\/\//);
    }
  });

  // Skills take the Project URL from `project_get`; a prompt that names one
  // would teach the opposite.
  it('offers default prompts that name no URL', () => {
    const withUrl = (openAiInterface(dir).defaultPrompt ?? []).filter((prompt) =>
      /https?:\/\/|\.form\.io/.test(prompt)
    );
    expect(withUrl).toEqual([]);
  });

  it.each(['logo', 'composerIcon'] as const)(
    'names a square image of at least 48 px inside the plugin as %s',
    (field) => {
      const declared = openAiInterface(dir)[field] ?? '';
      const file = path.resolve(root, declared);
      expect(declared, `${field} is not set`).not.toBe('');
      expect(file.startsWith(`${root}${path.sep}`), `${declared} is outside the plugin`).toBe(true);
      expect(fs.existsSync(file), `${declared} does not exist`).toBe(true);
      const size = pngSize(file);
      expect(size, `${declared} is not a PNG`).toBeDefined();
      expect(size?.width).toBe(size?.height);
      expect(size?.width ?? 0).toBeGreaterThanOrEqual(48);
    }
  );
});
