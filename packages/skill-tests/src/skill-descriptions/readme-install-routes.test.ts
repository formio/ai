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

import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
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

  // A marketplace whose install has not been verified end to end says so rather
  // than naming a command: publishing an unverified recipe costs the reader more
  // than an honest gap does. Each per-client section must carry one or the other.
  //
  // Asserted over the `#### <Client>` sections the README uses now — the table it
  // used to carry was removed deliberately, and matching table rows made this
  // suite silently vacuous once it went.
  it('either names the install command or marks the route as not live yet', () => {
    const text = readme();
    const sections = [...text.matchAll(/^#### (.+)$/gm)];
    const perClient = sections
      .map((match, index) => {
        const start = match.index ?? 0;
        const next = sections[index + 1]?.index ?? text.length;
        return { client: match[1].trim(), body: text.slice(start, next) };
      })
      .filter(({ client }) => /Claude Code|Cursor|Codex|Copilot|VS Code/i.test(client));

    expect(perClient.length, 'one section per marketplace client').toBeGreaterThanOrEqual(4);
    for (const { client, body } of perClient) {
      expect(body, `${client} must name a command or say the route is not live`).toMatch(
        /```|`[^`]+`|coming soon/i
      );
    }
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
