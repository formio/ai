// packages/mcp/README.md holds the one table of server options, and the other READMEs
// link to it instead of keeping copies that drift. The table is checked against the
// variables config.ts reads, and the restrictions section against the annotations.

import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { registerAllTools } from '../tools/index.js';
import { connectTools } from './test-helpers.js';

const REPO = path.resolve(__dirname, '../../../..');
const PACKAGE_README = 'packages/mcp/README.md';
const LINKING_READMES = ['README.md', 'plugins/formio-ai/README.md'];
const CLIENTS = ['Claude Code', 'Cursor', 'Codex', 'GitHub Copilot CLI', 'VS Code'];

function read(document: string): string {
  return fs.readFileSync(path.join(REPO, document), 'utf8');
}

/** The text of a `##` or `###` section, up to the next heading of the same or higher level. */
function section(text: string, heading: string): string {
  const lines = text.split('\n');
  const start = lines.findIndex((line) => line.replace(/^#+\s*/, '') === heading);
  if (start < 0) return '';
  const level = lines[start].match(/^#+/)?.[0].length ?? 2;
  const end = lines.findIndex(
    (line, index) =>
      index > start && /^#+\s/.test(line) && (line.match(/^#+/)?.[0].length ?? 9) <= level
  );
  return lines.slice(start + 1, end < 0 ? undefined : end).join('\n');
}

function tableRows(text: string): string[][] {
  return text
    .split('\n')
    .filter((line) => line.trimStart().startsWith('|'))
    .map((line) =>
      line
        .trim()
        .replace(/^\||\|$/g, '')
        .split('|')
        .map((cell) => cell.trim())
    );
}

function variablesReadInConfig(): string[] {
  const source = read('packages/mcp/src/config.ts');
  return [
    ...new Set([...source.matchAll(/process\.env\.(FORMIO_[A-Z0-9_]+)/g)].map((m) => m[1])),
  ].sort();
}

const options = () => section(read(PACKAGE_README), 'Environment variables');

describe('the server options reference', () => {
  it('has the columns Variable, Type, Default and Description', () => {
    const [header] = tableRows(options());
    expect(header).toEqual(['Variable', 'Type', 'Default', 'Description']);
  });

  it('has a row for exactly the variables config.ts reads', () => {
    const documented = tableRows(options())
      .slice(2)
      .map(([variable]) => variable.replace(/`/g, ''))
      .sort();
    expect(variablesReadInConfig()).toContain('FORMIO_READ_ONLY');
    expect(documented).toEqual(variablesReadInConfig());
  });

  it('states the resolution order once', () => {
    const statements = options()
      .split(/(?<=[.!?])\s+/)
      .filter((sentence) => /formio\.json[^.]*mapping[^.]*environment/i.test(sentence));
    expect(statements).toHaveLength(1);
  });

  it.each(LINKING_READMES)('%s keeps no copy and links to it', (document) => {
    const text = read(document);
    expect(text.split('\n').filter((line) => /^\|\s*`FORMIO_/.test(line))).toEqual([]);
    expect(text).toMatch(/packages\/mcp(\/README\.md)?#environment-variables/);
  });
});

describe('restricting what the server can do', () => {
  const restricting = () => section(read(PACKAGE_README), 'Restricting what the server can do');

  it('lists exactly the tools annotated destructive', async () => {
    const client = await connectTools((server) => registerAllTools(server, {}));
    const { tools } = await client.listTools();
    const destructive = tools
      .filter(({ annotations }) => annotations?.destructiveHint === true)
      .map(({ name }) => name)
      .sort();
    const listLine = restricting()
      .split('\n')
      .find((line) => /destructive/i.test(line) && /`form_update`/.test(line));
    const listed = [...(listLine ?? '').matchAll(/`([a-z]+_[a-z_]+)`/g)].map((m) => m[1]).sort();

    expect(destructive.length).toBeGreaterThan(0);
    expect(listed).toEqual(destructive);
  });

  it('names both controls', () => {
    expect(restricting()).toContain('FORMIO_READ_ONLY');
    expect(restricting()).toContain('FORMIO_DISABLED_TOOLS');
    expect(restricting()).toContain('TOOL_DISABLED');
  });

  it.each(CLIENTS)('has an entry for %s', (client) => {
    expect(restricting()).toMatch(new RegExp(`\\*\\*${client}\\*\\*`));
  });
});
