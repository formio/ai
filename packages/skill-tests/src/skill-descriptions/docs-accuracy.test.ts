// Instructions a reader copies have to work. Each check here stands for a way the
// published docs once failed someone who followed them exactly.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const read = (path: string) => readFileSync(join(repoRoot, path), 'utf8');

/**
 * Every committed markdown page that speaks for the current release. The pages in
 * scripts/claude-directory/ link from where the build puts them, so
 * claude-directory.test.ts checks their links in the built tree.
 */
const docs = execFileSync('git', ['ls-files', '*.md'], { cwd: repoRoot, encoding: 'utf8' })
  .split('\n')
  .filter(Boolean)
  .filter((path) => existsSync(join(repoRoot, path)))
  .filter(
    (path) =>
      !/^openspec\/|CHANGELOG\.md$|^\.changeset\/|\/fixtures\/|opsx|^scripts\/claude-directory\//.test(
        path
      )
  );

const withoutFences = (text: string) => text.replace(/^ *```[\s\S]*?^ *```/gm, '');

/** The anchor GitHub gives each heading, numbering repeats. */
function anchors(path: string): Set<string> {
  const seen = new Map<string, number>();
  return new Set(
    [...withoutFences(read(path)).matchAll(/^#{1,6}\s+(.+)$/gm)].map(([, heading]) => {
      const slug = heading
        .replace(/<!--.*?-->/g, '')
        .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
        .trim()
        .toLowerCase()
        .replace(/[^\p{L}\p{N}_\- ]/gu, '')
        .replace(/ /g, '-');
      const count = seen.get(slug) ?? 0;
      seen.set(slug, count + 1);
      return count === 0 ? slug : `${slug}-${count}`;
    })
  );
}

/** The repository path and anchor a link names, or null for an outside link. */
function target(from: string, link: string): { path: string; anchor: string } | null {
  const own = link.match(
    /^https:\/\/github\.com\/formio\/ai(?:\/(?:tree|blob)\/main\/([^#]*))?(?:#(.*))?$/
  );
  if (own) return { path: normalize(own[1] || '.'), anchor: own[2] ?? '' };
  if (/^[a-z][a-z+.-]*:/i.test(link)) return null;
  const [path, anchor = ''] = link.split('#');
  return { path: path ? normalize(join(dirname(from), path)) : from, anchor };
}

function brokenLinks(from: string): string[] {
  return [...withoutFences(read(from)).matchAll(/\]\(([^)\s]+)\)/g)]
    .map(([, link]) => ({ link, to: target(from, link) }))
    .filter(({ to }) => {
      if (!to) return false;
      if (!existsSync(join(repoRoot, to.path))) return true;
      if (!to.anchor || to.anchor === 'readme') return false;
      const page = to.path.endsWith('.md') ? to.path : join(to.path, 'README.md');
      return existsSync(join(repoRoot, page)) && !anchors(page).has(to.anchor);
    })
    .map(({ link }) => link);
}

describe('links in the docs', () => {
  it.each(docs)('%s links only to pages and headings that exist', (path) => {
    expect(brokenLinks(path)).toEqual([]);
  });

  // ai.form.io is the UAG demo's API server. The site is formio.github.io/uag.
  // The Smithery listing was withdrawn.
  it.each(docs)('%s names no retired site', (path) => {
    expect(read(path).match(/ai\.form\.io\/(developers|examples)|smithery\.ai/g) ?? []).toEqual([]);
  });
});

describe('install commands', () => {
  // Claude Code compares marketplace sources as written, so `formio/ai` and its full
  // URL clash: whoever follows two of our pages is refused at the second. The full
  // URL also clones over HTTPS, where the short form can need an SSH key.
  it.each([...docs, 'packages/skill-tests/src/extensions/core-check.ts'])(
    '%s adds the Claude Code marketplace by its full URL',
    (path) => {
      const sources = [...read(path).matchAll(/(?<![\w-] )\/plugin marketplace add ([^\s`]+)/g)];
      for (const [, source] of sources) {
        expect(source).toMatch(/^https:\/\/github\.com\/formio\/[a-z-]+\.git$/);
      }
    }
  );

  // Cursor skips a link whose target is outside ~/.cursor/plugins/local, and skips
  // a folder whose name starts with a dot, which is where the clone belongs.
  it('keeps the Cursor clone inside the folder its links are loaded from', () => {
    const cursor = read('README.md').split('#### Cursor\n')[1]?.split('\n#### ')[0] ?? '';
    expect(cursor).toMatch(/git clone \S+ ~\/\.cursor\/plugins\/local\/\.formio-ai\n/);
    const links = [...cursor.matchAll(/ln -s (\S+) (\S+)/g)];
    expect(links.length).toBeGreaterThan(0);
    for (const [, from, to] of links) {
      expect(from).toMatch(/^\.formio-ai\/plugins\/formio-ai/);
      expect(to).toMatch(/^~\/\.cursor\/plugins\/local\//);
    }
  });

  it('names the plugin with its marketplace in every Copilot install', () => {
    for (const path of docs) {
      for (const [, plugin] of read(path).matchAll(/copilot plugin install ([^\s`]+)/g)) {
        expect(plugin, path).toMatch(/@formio$/);
      }
    }
  });
});

describe('claims about the server', () => {
  const engines = (path: string): string => {
    const { engines: value } = JSON.parse(read(path)) as { engines: { node: string } };
    return value.node.replace('>=', '');
  };

  it.each(['README.md', 'llms-install.md', 'packages/mcp/README.md'])(
    '%s states the Node.js version the server requires',
    (path) => {
      expect(read(path)).toContain(`Node.js ${engines('packages/mcp/package.json')} or newer`);
    }
  );

  it('README.md offers no transport the server does not have', () => {
    expect(read('README.md')).not.toMatch(/\bSSE\b|Streamable HTTP/);
  });

  it.each(['packages/mcp/DOCKERHUB.md', 'packages/mcp/README.md', 'README.md'])(
    '%s lists every tool',
    (path) => {
      const cases = read('packages/mcp/src/__tests__/live/cases.ts');
      const tools = new Set(
        cases
          .match(/\b(?:form|role|action|project|server)_[a-z_]+\b/g)
          ?.filter((name) => existsSync(join(repoRoot, `packages/mcp/src/tools/${name}.ts`)))
      );
      expect(tools.size).toBe(25);
      expect([...tools].filter((tool) => !read(path).includes(`\`${tool}\``))).toEqual([]);
    }
  );

  it('llms-install.md promises no install-time prompt', () => {
    expect(read('llms-install.md')).not.toMatch(/both ask for it|Install-time prompts are/);
  });
});

describe('clients configured by hand', () => {
  const CLIENTS = [
    'Claude Code',
    'Claude Desktop',
    'Cursor',
    'VS Code',
    'GitHub Copilot CLI',
    'Codex',
    'Kiro',
    'Antigravity',
    'OpenCode',
    'Cline',
    'Devin Desktop',
    'Zed',
  ];

  it.each(CLIENTS)('the README says where %s reads the server from', (client) => {
    const manual = read('README.md').split('### Manual configuration')[1]?.split('\n## ')[0] ?? '';
    const rows = manual.split('\n').filter((line) => line.startsWith('| '));
    expect(rows.some((row) => row.split('|')[1].includes(client))).toBe(true);
  });
});
