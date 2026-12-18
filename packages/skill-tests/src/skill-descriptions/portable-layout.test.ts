// Layout invariants that keep the library installable by the `skills` CLI into
// any agent's directory.
//
// The CLI installs once into a consumer project's `.agents/skills/` — the one
// path Cursor, Codex, and GitHub Copilot all read, and the only path Codex reads
// — and symlinks Claude Code to the same files. Two things break that: a skill
// reachable only through a symlink (the CLI does not follow them during
// discovery, which is why the committed `.claude/skills/formio-*` links are
// invisible to it), and a skill body that depends on being read from a
// client-specific directory.
//
// These are regression guards: the library satisfies them today, and they lock
// that in before the marketplace declaration makes the CLI the documented
// install path.

import { existsSync, lstatSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { allSkillDocuments, allSkills, repoRoot, skillRoots } from './helpers.js';

const pluginDir = join(repoRoot, 'plugins/formio-ai');

// The marketplace entry declares this path; the CLI reads skill paths from it.
const MARKETPLACE = join(repoRoot, '.claude-plugin/marketplace.json');

const CLIENT_SKILL_DIRS = ['.claude/skills/', '.cursor/skills/', '.github/skills/'];

// Every markdown file and every SKILL.md under every skills root, core and extensions.
function markdownFiles(): string[] {
  return allSkillDocuments().map((doc) => join(repoRoot, doc.path));
}

function skillMdPaths(): string[] {
  return allSkills().map((skill) => join(repoRoot, skill.path));
}

// An installed skill lives wherever the client puts it, not under this
// repository's plugins/formio-ai*/ directories, or the plugin/ and extensions/ they
// replaced. A path that names any of those prefixes
// resolves only inside the repository, so a file the agent is told to load would
// not be there.
describe('no skill names a repository path', () => {
  it.each(['plugins/formio-ai', 'plugin/skills/', 'extensions/'])(
    'no skill markdown contains %s',
    (prefix) => {
      const offenders = markdownFiles()
        .filter((path) => readFileSync(path, 'utf8').includes(prefix))
        .map((path) => relative(repoRoot, path));
      expect(offenders).toEqual([]);
    }
  );
});

describe('no skill hides behind a symlink', () => {
  it('every SKILL.md is reachable without traversing one', () => {
    const roots = new Set(skillRoots().map((root) => join(repoRoot, root)));
    const throughSymlink = skillMdPaths().filter((skillMd) => {
      let current = dirname(skillMd);
      while (!roots.has(current) && current !== repoRoot) {
        if (lstatSync(current).isSymbolicLink()) {
          return true;
        }
        current = dirname(current);
      }
      return lstatSync(skillMd).isSymbolicLink();
    });

    expect(throughSymlink.map((file) => relative(repoRoot, file))).toEqual([]);
  });
});

describe('no skill depends on a client-specific directory', () => {
  it('names no per-client skills directory outside an eval runbook', () => {
    const offenders = markdownFiles()
      .filter((file) => !file.includes('/evals/'))
      .filter((file) => {
        const body = readFileSync(file, 'utf8');
        return CLIENT_SKILL_DIRS.some((dir) => body.includes(dir));
      });

    expect(offenders.map((file) => relative(repoRoot, file))).toEqual([]);
  });
});

describe('the marketplace-declared path exposes the whole library', () => {
  it('declares ./plugins/formio-ai as the plugin source', () => {
    const marketplace = JSON.parse(readFileSync(MARKETPLACE, 'utf8')) as {
      plugins: Array<{ name: string; source: unknown }>;
    };
    const entry = marketplace.plugins.find((plugin) => plugin.name === 'formio-ai');

    expect(entry?.source).toBe('./plugins/formio-ai');
  });

  it('resolves every top-level skill from that path', () => {
    const declared = join(repoRoot, '.', 'plugins/formio-ai');
    const skills = readdirSync(join(declared, 'skills'), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .filter((entry) => existsSync(join(declared, 'skills', entry.name, 'SKILL.md')))
      .map((entry) => entry.name);

    expect(skills).toContain('formio-application');
    expect(skills).toContain('formio-resource-planner');
    expect(skills.length).toBeGreaterThanOrEqual(10);
  });

  it('resolves the nested Angular sub-skill from that path', () => {
    expect(
      existsSync(join(pluginDir, 'skills/formio-angular/formio-angular-resources/SKILL.md'))
    ).toBe(true);
  });
});
