// Where workspace packages live (`workspace-package-layout` spec).
//
// Every directory under packages/ is named for the npm package it holds, without
// the @formio/ scope — the same rule plugins/<plugin-name>/ follows — so the
// server published as @formio/mcp lives at packages/mcp/.

import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const REPO_ROOT = path.resolve(__dirname, '../../../..');
const PACKAGES_ROOT = path.join(REPO_ROOT, 'packages');
const SCOPE = '@formio/';

interface PackageJson {
  name?: string;
  repository?: { directory?: string };
}

function readJson<T>(file: string): T {
  return JSON.parse(fs.readFileSync(file, 'utf8')) as T;
}

// Directories git tracks; a dot-directory is local output (an eval run's
// artifacts), not a package.
function packageDirectories(): string[] {
  return fs
    .readdirSync(PACKAGES_ROOT, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .sort();
}

describe('workspace packages are named for their npm package', () => {
  it('the MCP server lives at packages/mcp', () => {
    const manifest = path.join(PACKAGES_ROOT, 'mcp/package.json');
    expect(fs.existsSync(manifest)).toBe(true);
    expect(readJson<PackageJson>(manifest).name).toBe('@formio/mcp');
  });

  it('leaves no packages/mcp-server directory', () => {
    expect(fs.existsSync(path.join(PACKAGES_ROOT, 'mcp-server'))).toBe(false);
  });

  it.each(packageDirectories())('packages/%s is named for its package', (dir) => {
    const manifest = path.join(PACKAGES_ROOT, dir, 'package.json');
    expect(fs.existsSync(manifest), `packages/${dir}/package.json`).toBe(true);
    expect(readJson<PackageJson>(manifest).name).toBe(`${SCOPE}${dir}`);
  });
});

describe('published metadata names the package path', () => {
  it('@formio/mcp declares repository.directory packages/mcp', () => {
    const manifest = path.join(PACKAGES_ROOT, 'mcp/package.json');
    const pkg = fs.existsSync(manifest) ? readJson<PackageJson>(manifest) : {};
    expect(pkg.repository?.directory).toBe('packages/mcp');
  });

  it('server.json names subfolder packages/mcp', () => {
    const server = readJson<{ repository?: { subfolder?: string } }>(
      path.join(REPO_ROOT, 'server.json')
    );
    expect(server.repository?.subfolder).toBe('packages/mcp');
  });
});
