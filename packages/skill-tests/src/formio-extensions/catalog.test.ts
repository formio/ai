// The extension catalog (`formio-extensions-skill` spec): a core skill whose
// description carries one trigger group per published extension and whose body is
// a registry table, one row per extension. It hands a request to the extension's
// skill when that is installed, and otherwise tells the user how to install it —
// never running the install, never working the extension's domain from memory.

import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  DESCRIPTION_BUDGET,
  descriptionOf,
  extensionTopLevelSkills,
  repoRoot,
} from '../skill-descriptions/helpers.js';

const skillMdPath = join(repoRoot, 'plugins/formio-ai/skills/formio-extensions/SKILL.md');
const read = (): string => readFileSync(skillMdPath, 'utf8');

const COLUMNS = [
  'Extension',
  'Skill',
  'Covers',
  'Skills CLI install',
  'Claude Code install',
  'Cursor install',
  'Codex install',
  'GitHub Copilot install',
] as const;

type Row = Record<(typeof COLUMNS)[number], string>;

function cells(line: string): string[] {
  return line
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((cell) => cell.trim());
}

function registry(): Row[] {
  const section = read().match(/^## The registry\n([\s\S]*?)(?=^## )/m)?.[1] ?? '';
  const lines = section.split('\n').filter((line) => line.startsWith('|'));
  const [header, , ...rows] = lines;
  expect(cells(header ?? '')).toEqual([...COLUMNS]);
  return rows.map(
    (line) => Object.fromEntries(cells(line).map((cell, i) => [COLUMNS[i], cell])) as Row
  );
}

// The trigger groups sit between "Use when the user asks for:" and "Not for:",
// separated by semicolons — one group per extension.
function triggerGroups(): string[] {
  const description = descriptionOf('formio-extensions');
  const clause = description.match(/Use when the user asks for: ([\s\S]*?)\. Not for:/)?.[1] ?? '';
  return clause.split('; ').filter(Boolean);
}

// Each extension's share of the catalog, and how many extensions the catalog's
// own text leaves room for. Over that, the change adding an extension rethinks the
// catalog (grouping extensions by category, say) rather than squeezing every group.
const PHRASE_GROUP_BUDGET = 150;
const EXTENSION_CAPACITY = 4;
const GROUP_SEPARATOR = '; ';

function notForClause(): string {
  return descriptionOf('formio-extensions').split('Not for:')[1] ?? '';
}

describe('formio-extensions layout and description', () => {
  it('exists with name: formio-extensions', () => {
    expect(existsSync(skillMdPath)).toBe(true);
    expect(read()).toMatch(/^name: formio-extensions$/m);
  });

  it('follows the three-clause template', () => {
    const description = descriptionOf('formio-extensions');
    expect(description).toMatch(/Use when the user asks for: /);
    expect(description).toMatch(/Not for: /);
    for (const owner of ['formio-form-builder', 'formio-form', 'formio-application']) {
      expect(description).toContain(`(see \`${owner}\`)`);
    }
  });

  it('names no extension skill, so it routes the same installed or not', () => {
    const description = descriptionOf('formio-extensions');
    for (const { name } of extensionTopLevelSkills()) {
      expect(description).not.toContain(name);
    }
  });

  it('carries the UAG triggers', () => {
    const description = descriptionOf('formio-extensions');
    for (const phrase of [
      /Universal Agent Gateway/,
      /fill in, triage, score or decide/,
      /every submission/,
      /agent-ready/,
      /chat/,
      /prefill/,
      /upload/,
    ]) {
      expect(description).toMatch(phrase);
    }
  });

  it(`stays within ${DESCRIPTION_BUDGET} characters`, () => {
    expect(descriptionOf('formio-extensions').length).toBeLessThanOrEqual(DESCRIPTION_BUDGET);
  });

  it(`keeps each extension's trigger group within ${PHRASE_GROUP_BUDGET} characters`, () => {
    const over = triggerGroups().filter((group) => group.length > PHRASE_GROUP_BUDGET);
    expect(over).toEqual([]);
  });

  it(`leaves room for ${EXTENSION_CAPACITY} trigger groups within ${DESCRIPTION_BUDGET} characters`, () => {
    const description = descriptionOf('formio-extensions');
    const groups = triggerGroups().join(GROUP_SEPARATOR);
    const fixed = description.length - groups.length;
    const room =
      EXTENSION_CAPACITY * PHRASE_GROUP_BUDGET + (EXTENSION_CAPACITY - 1) * GROUP_SEPARATOR.length;
    expect(fixed + room, `fixed text is ${fixed} characters`).toBeLessThanOrEqual(
      DESCRIPTION_BUDGET
    );
  });

  // The Not-for clause is shared by every row, so it must hold unchanged as rows
  // are added: it disambiguates core work in general, never one extension's subject.
  it("names no extension's subject in its Not-for clause", () => {
    const subjectWords = registry()
      .flatMap((row) => row.Extension.match(/[A-Za-z]{4,}|\b[A-Z]{2,}\b/g) ?? [])
      .map((word) => word.toLowerCase());
    const notFor = notForClause().toLowerCase();
    expect(subjectWords.filter((word) => new RegExp(`\\b${word}`).test(notFor))).toEqual([]);
  });

  it('has one trigger group per registry row', () => {
    expect(triggerGroups()).toHaveLength(registry().length);
  });
});

describe('the registry', () => {
  it('has a row for every extension and names only extension skills', () => {
    const skills = registry().map((row) => row.Skill.replace(/`/g, ''));
    expect(skills.sort()).toEqual(
      extensionTopLevelSkills()
        .map(({ name }) => name)
        .sort()
    );
  });

  it('gives the UAG row its install routes', () => {
    const uag = registry().find((row) => row.Skill === '`formio-uag`');
    expect(uag?.['Skills CLI install']).toBe('`npx skills add formio/uag`');
    expect(uag?.['Claude Code install']).toContain('`/plugin install formio-ai-uag@formio`');
    expect(uag?.['Cursor install']).toContain('`formio-ai-uag`');
    expect(uag?.['Cursor install']).toContain('~/.cursor/plugins/local/');
    expect(uag?.['Cursor install']).toContain('https://github.com/formio/ai#cursor');
    expect(uag?.['Codex install']).toContain('`codex plugin add formio-ai-uag@formio`');
    expect(uag?.['Codex install']).toContain('IDE extension');
    expect(uag?.['GitHub Copilot install']).toContain(
      '`copilot plugin install formio-ai-uag@formio`'
    );
    expect(uag?.['GitHub Copilot install']).toContain('VS Code');
  });

  // Every client with a marketplace index has its plugin route
  // (`multi-client-distribution` spec), so no column sends the user elsewhere.
  it('marks no plugin route as not yet live', () => {
    for (const row of registry()) {
      expect(Object.values(row).join(' | '), row.Skill).not.toMatch(/not yet live/i);
    }
  });
});

describe('the catalog body', () => {
  it('hands off to an installed extension, bare or namespaced', () => {
    const installed = read().match(/^## When the extension is installed\n([\s\S]*?)(?=^## )/m)?.[1];
    expect(installed).toMatch(/load/i);
    expect(installed).toMatch(/namespaced/);
  });

  it('tells the user how to install a missing extension and waits', () => {
    const missing =
      read().match(/^## When the extension is not installed\n([\s\S]*?)(?=^## )/m)?.[1] ?? '';
    expect(missing).toMatch(/install route/i);
    expect(missing).toMatch(/reload/i);
    expect(missing).toMatch(/do not run/i);
    expect(missing).toMatch(/from (memory|general knowledge)/i);
    expect(missing).toMatch(/core skill owns/i);
  });

  // A core library installed with the Skills CLI has no plugin, and in Cursor
  // no clone to link from: the extension goes in the way the core came in.
  it('offers the extension by the route the core library was installed by', () => {
    const missing =
      read().match(/^## When the extension is not installed\n([\s\S]*?)(?=^## )/m)?.[1] ?? '';
    expect(missing).toMatch(/same route/i);
    expect(missing).toContain('.agents/skills/');
    expect(missing).toMatch(/namespaced/);
  });

  it('says what is lost when the user declines', () => {
    expect(read()).toMatch(/^## If the user declines\n/m);
  });
});
