// The `formio-mcp-setup` skill and the preflight contract every other skill
// carries.
//
// A skills-only install (`npx skills add formio/ai`) delivers no MCP server —
// the string `mcp` does not appear anywhere in that CLI. The skills therefore
// have to connect it themselves: each one checks for the tools before its first
// call, and hands off to `formio-mcp-setup` when they are missing.
//
// The load-bearing rule is the raw-HTTP prohibition. `formio-api` documents the
// whole Form.io REST surface, so an agent with no tools and no prohibition will
// hand-roll requests against a live deployment — worse than stopping.

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { DESCRIPTION_BUDGET, allSkills, entryDocuments, isUngated, repoRoot } from './helpers.js';

const skillsRoot = join(repoRoot, 'plugins/formio-ai/skills');
const setupSkillDir = join(skillsRoot, 'formio-mcp-setup');
const setupSkillMd = join(setupSkillDir, 'SKILL.md');
const descriptionSnapshot = join(
  dirname(fileURLToPath(import.meta.url)),
  'fixtures/descriptions-before-preflight.json'
);

function body(path: string): string {
  return readFileSync(path, 'utf8').replace(/^---\n[\s\S]*?\n---/, '');
}

// Every SKILL.md and branch document: each carries the shared preflight.
function skillMdPaths(): string[] {
  return entryDocuments().map((path) => join(repoRoot, path));
}

describe('formio-mcp-setup skill', () => {
  it('exists in a directory named after itself', () => {
    expect(existsSync(setupSkillMd)).toBe(true);
    expect(readFileSync(setupSkillMd, 'utf8')).toMatch(/^name: formio-mcp-setup$/m);
  });

  it('triggers on a missing server, an explicit install request, and a preflight handoff', () => {
    const description =
      allSkills().find((skill) => skill.frontmatter.name === 'formio-mcp-setup')?.description ?? '';

    expect(description.length).toBeGreaterThan(0);
    expect(description.length).toBeLessThanOrEqual(DESCRIPTION_BUDGET);
    expect(description).toMatch(/MCP server/i);
    expect(description.toLowerCase()).toMatch(/install|connect|configure/);
    expect(description.toLowerCase()).toMatch(
      /missing|not available|unavailable|no form\.io tools/
    );
    expect(description).toContain('Not for');
  });

  // The too-old branch tells the agent to edit the pin in "the file your client
  // reads" — which does not exist for a plugin install, where the pin belongs to
  // the plugin. The missing-server branch already handles that case; without the
  // same answer here an agent hunts for an `mcpServers` entry nothing wrote, and
  // writing one leaves two servers configured.
  it('answers the too-old case for a plugin install as well as a file', () => {
    const text = body(setupSkillMd);
    const branch = text.slice(
      text.indexOf('### Already connected, but too old'),
      text.indexOf('## Step 2')
    );

    expect(branch.length).toBeGreaterThan(0);
    expect(branch).toMatch(/marketplace/i);
    expect(branch).toMatch(/update the plugin/i);
  });

  // Every launch block pins a release that ships project_get, so an entry that
  // already names the blocks' version launches a server that has it: the answer is
  // to reload and look again, not to edit the pin over itself. The branch written
  // for the window before project_get was published is gone, with the version
  // notes that only applied to releases older than every pin.
  it('sends a matching pin to reload, not round an upgrade loop', () => {
    const text = body(setupSkillMd);
    const branch = text.slice(
      text.indexOf('### Already connected, but too old'),
      text.indexOf('## Step 2')
    );

    expect(branch.length).toBeGreaterThan(0);
    expect(branch).toMatch(/already names the same version/i);
    expect(branch).toMatch(/do not edit/i);
    expect(branch).toMatch(/Step 5/);
    expect(branch).not.toMatch(/not (?:yet )?(?:been )?published|no published release/i);
  });

  it('keeps both upgrade paths', () => {
    const text = body(setupSkillMd);
    const branch = text.slice(
      text.indexOf('### Already connected, but too old'),
      text.indexOf('## Step 2')
    );
    expect(branch).toMatch(/update the plugin/i);
    expect(branch).toMatch(/The blocks carry a newer version/);
  });

  it('carries no version note older than every pin', () => {
    for (const file of [setupSkillMd, join(repoRoot, 'llms-install.md')]) {
      const text = readFileSync(file, 'utf8');
      expect(text, file).not.toMatch(/>=0\.9\.0/);
      expect(text, file).not.toMatch(/\b0\.9\.0\b/);
    }
  });

  // Every client reads a different file, and two do not use `mcpServers` at all.
  // All four stay documented, because the fallback still writes them all.
  it('documents all four client configurations with the right shape', () => {
    const text = body(setupSkillMd);

    expect(text).toContain('.mcp.json');
    expect(text).toContain('.cursor/mcp.json');
    expect(text).toContain('.vscode/mcp.json');
    expect(text).toContain('.codex/config.toml');
    expect(text).toContain('mcpServers');
    expect(text).toMatch(/"servers"/);
    expect(text).toMatch(/\[mcp_servers\.formio-mcp\]/);
  });

  // Writing four files for three clients the user does not run is noise the
  // agent can avoid: it knows which product it is. Detection is by self-
  // identity, then one question, and only then the write-everything fallback.
  it("writes the running client's file first, with all four as the fallback", () => {
    const text = body(setupSkillMd);

    expect(text).toMatch(/client you are running|running client|which client you are/i);
    // The fallback is explicit, and it is the last resort rather than the default.
    expect(text).toMatch(/cannot determine|cannot tell|not sure|unclear/i);
    expect(text).toMatch(/inert/);
    // Stale directories are not evidence of the running host.
    expect(text).toMatch(/\.vscode\/|\.cursor\//);
    // The old rule must be gone: it forbade the detection this step now requires.
    expect(text).not.toMatch(/Do not try to work out which client/i);
  });

  it('launches the published server and hard-codes no configuration', () => {
    const text = body(setupSkillMd);

    expect(text).toContain('@formio/mcp');
    expect(text).toMatch(/npx/);
    // No project URL, base URL, or key baked into what it writes.
    const fenced = [...text.matchAll(/```[a-z]*\n([\s\S]*?)```/g)]
      .map((match) => match[1])
      .join('\n');
    expect(fenced).not.toMatch(/FORMIO_API_KEY\s*[:=]/);
    expect(fenced).not.toMatch(/https:\/\/[a-z0-9.-]*form\.io/i);
  });

  it('writes only workspace-relative paths', () => {
    const text = body(setupSkillMd);

    expect(text).not.toMatch(/~\/\.(codex|cursor|claude)/);
    expect(text).not.toMatch(/\$HOME/);
  });

  it('gates on approval, names every reload step, and hands control back', () => {
    const text = body(setupSkillMd).toLowerCase();

    expect(text).toMatch(/approv/);
    for (const client of ['claude', 'cursor', 'vs code', 'codex']) {
      expect(text, `reload guidance for ${client}`).toContain(client);
    }
    expect(text).toMatch(/restart|reload|reconnect/);
    expect(text).toMatch(/re-?ask|re-?issue|ask again|repeat your request/);
  });

  // The Claude Code plugin runs a server it carries, whose dependencies Claude Code
  // installs straight from the public npm registry without reading .npmrc. On a
  // network that reaches npm only through a mirror that install fails, and the
  // manual npx connection — which reads .npmrc — is the route that still works.
  it('routes a Claude Code plugin whose server could not install to the npx connection', () => {
    const text = body(setupSkillMd);
    const start = text.search(/^## When the formio-ai plugin's server does not start$/m);
    expect(start, 'section heading').toBeGreaterThan(-1);
    const section = text.slice(start, text.indexOf('\n## ', start + 1)).toLowerCase();

    expect(section).toContain('claude code');
    expect(section).toMatch(/mirror/);
    expect(section).toContain('.npmrc');
    expect(section).toMatch(/npx/);
    expect(section).toMatch(/do not edit|never edit/);
  });

  it('offers a path where npx cannot reach the registry', () => {
    const text = body(setupSkillMd).toLowerCase();

    expect(text).toMatch(/offline|air-?gapped|cannot reach|no network|blocked/);
    expect(text).toMatch(/global install|npm install -g|\.mcpb/);
  });
});

describe('preflight contract', () => {
  it('is present in every other skill body', () => {
    const missing = skillMdPaths()
      .filter((path) => !isUngated(path))
      .filter((path) => {
        const text = body(path);
        return !(
          text.includes('form_list') &&
          text.includes('formio-mcp-setup') &&
          /preflight/i.test(text)
        );
      });

    expect(missing.map((path) => relative(repoRoot, path))).toEqual([]);
  });

  it('forbids working around missing tools with raw HTTP', () => {
    const offenders = skillMdPaths()
      .filter((path) => !isUngated(path))
      .filter((path) => !/\bHTTP\b/i.test(body(path).split(/^## /m)[0] + body(path)));

    expect(offenders.map((path) => relative(repoRoot, path))).toEqual([]);
  });

  it('does not tell the setup skill to load itself', () => {
    const preflight = body(setupSkillMd);

    expect(preflight).not.toMatch(/load the `formio-mcp-setup` skill/i);
  });

  // The preflight belongs in bodies. Frontmatter is bound by the 1,024-character
  // budget and by trigger-collision guards, so it must not move.
  //
  // The fixture is a deliberate snapshot, not an immutable law: when a change
  // means to edit a description, it updates the fixture and says why. Three
  // entries have moved since the snapshot was taken — formio-application dropped
  // the sentence promising a `.mcp.json` write and a Claude Code restart, because
  // the step that did that is gone; formio-sdk dropped `Formio.builder` from its
  // rendering clause, because the library no longer documents the form builder;
  // and formio-mcp-setup now says it asks the server which project the directory
  // resolves to and captures only the URL it reports missing, rather than offering
  // to capture both, because the server owns that wording and the step probes
  // before it asks.
  //
  // formio-application has moved once more: its `Not for:` clause now names
  // `formio-react` and `formio-react-resources`, because React is a second
  // framework row in FRAMEWORK.md's registry and framework-explicit React
  // phrasing must route past the orchestrator the way Angular's already does.
  //
  // formio-form has moved too: its `Not for:` clause now names `formio-react`,
  // because React-named embedding has its own sub-skill, and its Angular clause
  // was shortened to keep the description inside the 1,024-character budget.
  //
  // formio-angular and formio-form moved again when Angular gained an embedding
  // sub-skill: the Angular parent became a two-branch router and claims Angular-named
  // embed triggers, and formio-form's Angular clause turned from "no such skill
  // exists" into a handoff. Both fixture entries were re-snapshotted with those
  // descriptions, which is what a deliberate change looks like here.
  //
  // formio-mcp-setup was ADDED to the fixture by that same change. It postdated
  // the original snapshot, so nothing was pinning the one description most likely
  // to drift as the setup flow changed. It has since moved again: the skill writes
  // the configuration for the client it is running in rather than all four in one
  // pass, and the description says so, because the write-everything path is now a
  // fallback rather than the promise.
  //
  // Three entries moved with the routing fix. formio-application claims a new app
  // that names a framework ("build me a CRM in React") and names only registered
  // skills in its Not-for clause, because framework-named builds with no plan used
  // to bounce between it and the framework skills; formio-angular's Not-for sends
  // an unplanned app to formio-application to match, and formio-application's
  // Not-for hands it only Angular- or React-named requests — on a planned project or in a
  // workspace of that framework — and its extend trigger says it holds inside such a
  // workspace, so a framework-neutral extension stays with the orchestrator. formio-mcp-setup no longer
  // routes logging in to Form.io to formio-auth — the server opens that login on
  // the first tool call, and formio-auth is about an application's own users.
  //
  // Two entries moved when password reset left the Reset Password action for the
  // email-token macro: formio-actions no longer claims reset-password actions, and
  // formio-auth claims password reset beside its email-token auth.
  //
  // When formio-uag joined the library every description was shortened, so the
  // library's combined listing stays near Claude Code's skill-listing budget; the
  // snapshot was re-taken from those, with the routing eval run before and after.
  //
  // Two entries moved when formio-uag left the core library for the UAG extension:
  // formio-actions and formio-form hand UAG work to formio-extensions, the catalog
  // that knows whether the extension is installed, instead of naming a skill that
  // may not be. The routing eval ran before and after, in both install profiles.
  //
  // Two more moved when mixed requests were found never to reach an extension:
  // formio-application and formio-form-builder point a form an AI agent fills in
  // or decides at the catalog. Then every description was shortened again, to a
  // combined 7,200 characters, so the core library leaves room in a default
  // listing; the routing eval ran before and after in all three profiles,
  // `core-pressure` included.
  it('left every existing description byte-identical', () => {
    const before = JSON.parse(readFileSync(descriptionSnapshot, 'utf8')) as Record<string, string>;
    const now = Object.fromEntries(
      allSkills().map((skill) => [
        relative(skillsRoot, join(repoRoot, skill.path)),
        skill.description,
      ])
    );

    for (const [path, description] of Object.entries(before)) {
      expect(now[path], `${path} description changed`).toBe(description);
    }
  });
});
