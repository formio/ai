// Only the setup skill hands out install commands.
//
// Every gated skill carried the same fallback quote for the case where the tools
// are absent AND `formio-mcp-setup` is not installed — a message telling the user
// to run `npx skills add formio/ai` and to configure `npx -y @formio/mcp@<version>`.
// Two problems with keeping it. It duplicates, in eleven places, instructions the
// setup skill owns and keeps current; and it is a runtime remote-code-execution
// instruction sitting in a document whose own rule is that the setup skill is the
// only remedy it offers. A skill that cannot reach its tools routes to the setup
// skill and stops; it names no install route of its own, because `npx skills add
// formio/ai` installs the library as a unit and the setup skill is therefore always
// present beside it.
//
// `formio-mcp-setup` is exempt: writing that configuration is its entire job.
// Angular's own scaffolding commands in BOOTSTRAP.md are a different subject —
// they install Angular, not this server — and are not covered here.

import { readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CORE_SKILLS_ROOT,
  allSkillDocuments,
  entryDocuments,
  isUngated,
  repoRoot,
} from './helpers.js';
import { CORE_CHECK_PARAGRAPH } from '../extensions/core-check.js';

const skillsRoot = join(repoRoot, CORE_SKILLS_ROOT);

// Every markdown file under every skills root, core and extensions.
function allMarkdown(): string[] {
  return allSkillDocuments().map((doc) => join(repoRoot, doc.path));
}

function read(path: string): string {
  return readFileSync(path, 'utf8');
}

// An extension installs without the core library, so its core-check paragraph is
// the one place outside the setup skill that names the core install route. Only
// that exact paragraph is exempt, and only in an extension.
function withoutCoreCheck(path: string, text: string): string {
  return relative(repoRoot, path).startsWith('plugins/formio-ai-')
    ? text.split(CORE_CHECK_PARAGRAPH).join('')
    : text;
}

function nonSetupDocs(): string[] {
  return allMarkdown().filter((path) => !path.includes('/formio-mcp-setup/'));
}

function offenders(paths: string[], predicate: (text: string) => boolean): string[] {
  return paths
    .filter((path) => predicate(withoutCoreCheck(path, read(path))))
    .map((path) => relative(repoRoot, path));
}

// The catalog is the one core skill that names how to install an extension: it
// exists to send the user there. Every other skill hands extension work to it.
describe('only the catalog names an extension install route', () => {
  const EXTENSION_ROUTE = /npx skills add formio\/(?!ai\b)|formio-ai-[a-z]+@formio/;

  it('the catalog names one', () => {
    const catalog = read(join(skillsRoot, 'formio-extensions/SKILL.md'));
    expect(catalog).toMatch(EXTENSION_ROUTE);
  });

  it('no other skill does', () => {
    const others = allMarkdown().filter((path) => !path.includes('/formio-extensions/'));
    expect(offenders(others, (text) => EXTENSION_ROUTE.test(text))).toEqual([]);
  });
});

describe('no skill but the setup skill carries a Form.io install command', () => {
  it('none tells the user to run the skills installer', () => {
    expect(offenders(nonSetupDocs(), (text) => /npx skills add formio\/ai/.test(text))).toEqual([]);
  });

  it('none spells a runnable launch of the MCP server', () => {
    expect(
      offenders(nonSetupDocs(), (text) =>
        /(npx|npm exec|npm x|pnpm dlx|yarn dlx|bunx)[^\n]*@formio\/mcp/.test(text)
      )
    ).toEqual([]);
  });

  it('none carries the old fallback quote', () => {
    expect(
      offenders(nonSetupDocs(), (text) =>
        /`formio-mcp-setup` skill that would connect it is not installed/.test(text)
      )
    ).toEqual([]);
  });

  // The setup skill still has them — it is the document whose job is writing that
  // configuration, and emptying it would leave the library with no install route
  // at all.
  it('the setup skill still documents the install route', () => {
    const setup = read(join(skillsRoot, 'formio-mcp-setup/SKILL.md'));

    expect(setup).toMatch(/@formio\/mcp/);
    expect(setup).toMatch(/npx/);
  });
});

// The fallback quote this once guarded — what to say when the tools are absent AND
// `formio-mcp-setup` is not installed either — is gone. `npx skills add formio/ai`
// installs the core library as a unit, so a core skill that is present never has the
// setup skill missing beside it, and eleven copies of a message for that state cost
// more attention than the state was worth. An extension, which installs on its own,
// covers that state once, in its core-check paragraph.
describe('the replacement still tells the user what to do', () => {
  const gatedSkillMd = () =>
    entryDocuments()
      .map((path) => join(repoRoot, path))
      .filter((path) => !isUngated(path));

  it('covers the sixteen gated documents — twelve skills and four branch documents', () => {
    expect(gatedSkillMd()).toHaveLength(16);
  });

  it('each still routes to the setup skill first', () => {
    expect(offenders(gatedSkillMd(), (text) => !/formio-mcp-setup/.test(text))).toEqual([]);
  });
});
