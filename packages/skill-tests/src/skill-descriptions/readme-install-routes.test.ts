// The README's install story.
//
// Two routes, and they are alternatives rather than steps: a plugin install for
// clients with a marketplace (skills plus the MCP server), and the skills CLI for
// everything else (skills only, with `formio-mcp-setup` connecting the server on
// first use). Nothing is hosted beyond the GitHub repository in either case, and
// neither route prompts for a URL — both are resolved per directory.
//
// The one thing the README must never do again is imply a single MCP config file
// works everywhere: Codex is TOML-only, and VS Code uses a `servers` key.

import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const readme = () => readFileSync(join(repoRoot, 'README.md'), 'utf8');
const llmsInstall = () => readFileSync(join(repoRoot, 'llms-install.md'), 'utf8');
const contributing = () => readFileSync(join(repoRoot, 'CONTRIBUTING.md'), 'utf8');

function gettingStarted(): string {
  const text = readme();
  const start = text.indexOf('## Getting Started');
  const end = text.indexOf('\n## ', start + 1);
  return text.slice(start, end === -1 ? undefined : end);
}

describe('README quickstart', () => {
  it('leads with the one command that works in any skills-capable agent', () => {
    expect(gettingStarted()).toContain('npx skills add formio/ai');
  });

  it('does not ask the reader to hand-write an MCP configuration file', () => {
    const section = gettingStarted();

    expect(section).not.toMatch(/create (a )?`?\.mcp\.json/i);
    expect(section).not.toMatch(/echo .* > \.mcp\.json/);
  });

  it('names the skill that connects the server on first use', () => {
    expect(gettingStarted()).toContain('formio-mcp-setup');
  });
});

describe('README install routes', () => {
  it('covers every client that has a marketplace', () => {
    const text = readme();

    for (const client of ['Claude Code', 'Cursor', 'Copilot', 'VS Code', 'Codex']) {
      expect(text, `install matrix must cover ${client}`).toContain(client);
    }
    expect(text).toContain('/plugin install formio-ai@formio');
  });

  // Every client with a plugin route names its install steps
  // (`multi-client-distribution` spec): no "coming soon" placeholders remain.
  //
  // Asserted over the `#### <Client>` sections the README uses — the table it
  // used to carry was removed deliberately, and matching table rows made this
  // suite silently vacuous once it went.
  const PLUGIN_CLIENTS = ['Claude Code', 'Cursor', 'Codex', 'GitHub Copilot CLI', 'VS Code'];

  function clientSections(): Array<{ client: string; body: string }> {
    const text = gettingStarted();
    const sections = [...text.matchAll(/^#### (.+)$/gm)];
    return sections.map((match, index) => {
      const start = match.index ?? 0;
      const next = sections[index + 1]?.index ?? text.length;
      return { client: match[1].trim(), body: text.slice(start, next) };
    });
  }

  it('has an install section for every plugin client', () => {
    const clients = clientSections().map((section) => section.client);
    expect(clients).toEqual(expect.arrayContaining(PLUGIN_CLIENTS));
  });

  it('names the install steps for every client, never a placeholder', () => {
    for (const { client, body } of clientSections()) {
      expect(body, `${client} must name its install steps`).toMatch(/```/);
      expect(body, `${client} still says coming soon`).not.toMatch(/coming soon/i);
    }
  });

  it('installs from this repository in each client', () => {
    const body = (client: string) =>
      clientSections().find((section) => section.client === client)?.body ?? '';
    expect(body('Codex')).toContain('codex plugin marketplace add formio/ai');
    expect(body('GitHub Copilot CLI')).toContain('copilot plugin marketplace add formio/ai');
    expect(body('GitHub Copilot CLI')).toContain('copilot plugin install formio-ai@formio');
    expect(body('VS Code')).toContain('chat.plugins.enabled');
    expect(body('VS Code')).toContain('chat.plugins.marketplaces');
    expect(body('VS Code')).toContain(
      'vscode://chat-plugin/install?source=formio%2Fai&plugin=formio-ai'
    );
  });

  // A fresh machine has no local plugins folder, and `ln -s` will not make one.
  it("creates Cursor's local plugins folder before linking into it", () => {
    const cursor = clientSections().find((section) => section.client === 'Cursor')?.body ?? '';
    const mkdir = cursor.indexOf('mkdir -p ~/.cursor/plugins/local');
    expect(mkdir, 'Cursor steps must create ~/.cursor/plugins/local').toBeGreaterThan(-1);
    expect(mkdir).toBeLessThan(cursor.indexOf('ln -s'));
  });

  // GitHub strips `vscode://` hrefs, so a link renders as dead text there: the
  // URL is given in a code block the reader can copy instead.
  it('gives the VS Code install URL as copyable text rather than a link', () => {
    const vscode = clientSections().find((section) => section.client === 'VS Code')?.body ?? '';
    expect(vscode).not.toMatch(/\]\(vscode:\/\//);
    expect(vscode).toMatch(/```[a-z]*\nvscode:\/\/chat-plugin\/install\?[^\n]+\n```/);
  });

  // Commands are published before every client has been tried by hand
  // (`skills-cli-distribution` spec): the README says which installs are
  // verified end to end and asks readers to report one that fails.
  it('says which installs are verified by hand and asks for reports', () => {
    const intro = gettingStarted().split(/^#### /m)[0];
    expect(intro).toMatch(/verified/i);
    expect(intro).toContain('pnpm check:clients');
    expect(intro).toMatch(/github\.com\/formio\/ai\/issues/);
  });

  // The Codex IDE extension does not load plugins; its users take the skills route.
  it('sends the Codex IDE extension to the skills-only route', () => {
    const codex = clientSections().find((section) => section.client === 'Codex')?.body ?? '';
    expect(codex).toMatch(/IDE extension/);
    expect(codex).toContain('npx skills add formio/ai');
  });

  // Rows are clients, columns are formio-ai and each extension plugin directory.
  it('carries a client-by-plugin matrix covering every client and plugin', () => {
    const extensions = readdirSync(join(repoRoot, 'plugins'))
      .filter((dir) => dir.startsWith('formio-ai-'))
      .sort();
    const lines = gettingStarted().split('\n');
    const header = lines.find((line) => line.startsWith('| Client |')) ?? '';
    const columns = header.split('|').map((cell) => cell.trim().replace(/`/g, ''));
    expect(columns).toEqual(expect.arrayContaining(['formio-ai', ...extensions]));

    const rows = lines
      .slice(lines.indexOf(header) + 2)
      .filter((line) => line.startsWith('|'))
      .map((line) => line.split('|')[1].trim());
    expect(rows).toEqual(expect.arrayContaining([...PLUGIN_CLIENTS, 'Codex IDE extension']));

    const other = lines.find((line) => line.startsWith('| Any other skills-capable agent |')) ?? '';
    expect(other).toContain('npx skills add formio/ai');
    expect(other).toContain('npx skills add formio/uag');
  });

  it('presents the two routes as alternatives, not steps', () => {
    const text = readme();

    expect(text).toMatch(/already includes|no need to|either route|alternative/i);
  });

  it('states that the skills CLI installs skills only', () => {
    const text = readme();

    expect(text).toMatch(/skills only|does not (itself )?configure|no MCP server/i);
  });

  // The plugin never prompted for a Project URL, and no longer prompts for a Base
  // URL either: both manifests launch the server with command and args alone.
  // Telling a reader to expect a prompt sends them looking for one that never
  // appears.
  it('does not claim the plugin install prompts for either URL', () => {
    const text = readme();

    expect(text).not.toMatch(/prompt you for the following configuration/i);
    expect(text).not.toMatch(/(plugin|install).{0,40}will (then )?prompt you/i);
  });

  it('says how the two URLs are actually supplied', () => {
    const text = readme();

    expect(text).toMatch(/project get|project set|formio\.json/);
  });

  it('still documents that there is no universal MCP config file', () => {
    expect(readme()).toContain('no universal `.mcp.json`');
  });
});

// Every doc that lists the marketplace indexes names all four
// (`multi-client-distribution` spec), so a contributor adding a plugin or an
// extension adds it to each.
describe('docs name every marketplace index', () => {
  const INDEXES = [
    '.claude-plugin/marketplace.json',
    '.cursor-plugin/marketplace.json',
    '.agents/plugins/marketplace.json',
    '.github/plugin/marketplace.json',
  ];
  const pluginsReadme = () => readFileSync(join(repoRoot, 'plugins/README.md'), 'utf8');

  it("CONTRIBUTING.md's client table gives every client its index", () => {
    const rows = contributing()
      .split('\n')
      .filter((line) => line.startsWith('| ') && line.includes('plugin.json'));
    for (const index of INDEXES) {
      expect(
        rows.some((row) => row.includes(index)),
        index
      ).toBe(true);
    }
    expect(rows.some((row) => /\|\s*none\s*\|$/.test(row))).toBe(false);
  });

  it('plugins/README.md has a new extension added to every index', () => {
    const adding = pluginsReadme().split('## Adding an extension')[1] ?? '';
    for (const index of INDEXES) expect(adding, index).toContain(index);
  });

  it("plugins/README.md sends the extension table's Install cell to the per-client table", () => {
    const available = pluginsReadme().split('## Available extensions')[1]?.split('\n## ')[0] ?? '';
    expect(available).toContain('(#installing-an-extension)');
  });
});

describe('the plugin package README', () => {
  const pluginReadme = () => readFileSync(join(repoRoot, 'plugins/formio-ai/README.md'), 'utf8');

  it('names the GitHub Copilot CLI among the clients reading plugin.json', () => {
    const row = pluginReadme()
      .split('\n')
      .find((line) => line.startsWith('| `plugin.json`'));
    expect(row).toContain('GitHub Copilot CLI');
  });

  it("sends readers of other clients to the root README's install steps", () => {
    expect(pluginReadme()).toContain(
      'https://github.com/formio/ai#option-2-agent-plugin-installation'
    );
  });
});

describe('agent-facing and contributor docs', () => {
  it('llms-install.md points an installing agent at the setup skill', () => {
    expect(llmsInstall()).toContain('formio-mcp-setup');
  });

  it('llms-install.md names the universal skills directory', () => {
    expect(llmsInstall()).toContain('.agents/skills');
  });

  it('CONTRIBUTING.md explains that the OpenSpec skill mirrors are generated', () => {
    const text = contributing();

    expect(text).toMatch(/\.claude\/skills\/openspec|generated.*mirror|openspec.*generated/i);
    expect(text).toMatch(/openspec/i);
  });
});

// Official-directory listings (`multi-client-distribution` spec): a committed
// runbook, followed by hand. Nothing in the repository submits to a directory,
// and which submissions are pending stays out of a public repository.
describe('official-directory runbook', () => {
  const DIRECTORIES = [
    'Claude plugin directory',
    'Cursor marketplace',
    'OpenAI plugin directory',
    '`github/awesome-copilot`',
  ];

  function runbook(): string {
    const text = contributing();
    const start = text.search(/^#{2,3} Listing in official directories$/m);
    if (start === -1) return '';
    const level = (text.slice(start).match(/^#+/) ?? ['##'])[0].length;
    const bodyStart = text.indexOf('\n', start) + 1;
    const next = text.slice(bodyStart).search(new RegExp(`^#{2,${level}} `, 'm'));
    return next === -1 ? text.slice(start) : text.slice(start, bodyStart + next);
  }

  it('CONTRIBUTING.md has a subsection per directory', () => {
    const headings = [...runbook().matchAll(/^#{3,4} (.+)$/gm)].map((match) => match[1].trim());
    expect(headings).toEqual(expect.arrayContaining(DIRECTORIES));
  });

  it('takes the listing text from the manifests rather than restating it', () => {
    expect(runbook()).toContain('extensions["com.openai"]');
  });

  it('says submissions are made by hand and their status is not committed', () => {
    expect(runbook()).toMatch(/by hand/);
    expect(runbook()).toMatch(/status/i);
  });

  it('no workflow or script submits to a directory', () => {
    const files = [
      ...readdirSync(join(repoRoot, '.github/workflows')).map(
        (file) => `.github/workflows/${file}`
      ),
      ...readdirSync(join(repoRoot, 'scripts'), { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => relative(repoRoot, join(entry.parentPath, entry.name))),
    ];
    const submitting = files.filter((file) =>
      /platform\.openai\.com\/plugins|cursor\.com\/marketplace\/publish|awesome-copilot|claude-plugins-official|claude\.ai\/directory/.test(
        readFileSync(join(repoRoot, file), 'utf8')
      )
    );
    expect(submitting).toEqual([]);
  });
});

// Extensions install separately (`skill-extensions` spec): the README lists them
// apart from the core skill table, each with its own install command, and the
// core table names the catalog skill that routes to them instead.
describe('README extensions', () => {
  function section(text: string, heading: string): string {
    const start = text.indexOf(heading);
    if (start === -1) return '';
    const level = heading.match(/^#+/)?.[0] ?? '##';
    const next = text.slice(start + heading.length).search(new RegExp(`\\n#{2,${level.length}} `));
    return text.slice(start, next === -1 ? undefined : start + heading.length + next);
  }

  const pluginReadme = () => readFileSync(join(repoRoot, 'plugins/formio-ai/README.md'), 'utf8');

  it.each([
    ['README.md', readme],
    ['plugins/formio-ai/README.md', pluginReadme],
  ])('%s keeps formio-uag out of the core skill table and lists the catalog', (_, read) => {
    const rows = read()
      .split('\n')
      .filter((line) => /^\| `formio-[a-z-]+` \|/.test(line));
    expect(rows.some((row) => row.startsWith('| `formio-uag` |'))).toBe(false);
    expect(rows.some((row) => row.startsWith('| `formio-extensions` |'))).toBe(true);
  });

  it('lists formio-uag as an extension with its own install commands', () => {
    const extensions = section(readme(), '### Extensions');
    expect(extensions).toContain('`formio-uag`');
    expect(extensions).toContain('npx skills add formio/uag');
    expect(extensions).toContain('/plugin install formio-ai-uag@formio');
  });

  it('links the UAG examples where they now live', () => {
    expect(readme()).not.toContain('./examples/agents/');
    expect(readme()).toContain('./plugins/formio-ai-uag/examples/');
  });
});
