// The skill runner's pure parts (skill-evals spec: "A local runner runs a
// harness end to end").

import { describe, expect, it } from 'vitest';
import { REQUIRED_FLAGS, missingFlags, readStream } from './runner/cli.js';
import {
  armArgs,
  refusedTools,
  invocations,
  liveGuard,
  mcpConfig,
  pluginManifestWithoutServers,
} from './runner/skills.js';

const SERVER = '/repo/plugins/formio-ai/server/stdio.js';

describe('mcpConfig', () => {
  const config = mcpConfig({ serverEntry: SERVER, disabledTools: ['form_get', 'project_set'] });
  const server = config.mcpServers['formio-mcp'];

  it('launches the server from this commit', () => {
    expect(server.args).toEqual([SERVER]);
  });

  it('sets FORMIO_READ_ONLY, so no eval can write to a deployment', () => {
    expect(server.env.FORMIO_READ_ONLY).toBe('true');
  });

  it('refuses the tools it is given', () => {
    expect(server.env.FORMIO_DISABLED_TOOLS).toBe('form_get,project_set');
  });
});

describe('armArgs', () => {
  const common = {
    prompt: 'Build a contact form.',
    mcpConfigPath: '/run/mcp.json',
    instructions: 'x',
  };

  it('loads the plugin copy for the with-skill arm, and may read its files', () => {
    const args = armArgs({ ...common, pluginDir: '/tmp/plugin' });
    expect(args[args.indexOf('--plugin-dir') + 1]).toBe('/tmp/plugin');
    expect(args[args.indexOf('--add-dir') + 1]).toBe('/tmp/plugin');
  });

  it('loads no plugin for the baseline arm', () => {
    expect(armArgs(common)).not.toContain('--plugin-dir');
    expect(armArgs(common)).not.toContain('--add-dir');
  });

  it('allows the Form.io tools and reading, and leaves shell commands refused', () => {
    const args = armArgs(common);
    const allowed = args.slice(
      args.indexOf('--allowedTools') + 1,
      args.indexOf('--append-system-prompt')
    );
    expect(allowed).toEqual(['mcp__formio-mcp', 'Skill', 'Read', 'Glob', 'Grep']);
    expect(args[args.indexOf('--permission-mode') + 1]).toBe('acceptEdits');
  });

  it.each([{}, { pluginDir: '/tmp/plugin' }])('keeps every run isolated (%o)', (arm) => {
    const args = armArgs({ ...common, ...arm });
    expect(args.slice(0, 2)).toEqual(['-p', 'Build a contact form.']);
    expect(args).toContain('--strict-mcp-config');
    expect(args[args.indexOf('--mcp-config') + 1]).toBe('/run/mcp.json');
    expect(args[args.indexOf('--setting-sources') + 1]).toBe('project');
    expect(args[args.indexOf('--output-format') + 1]).toBe('stream-json');
  });

  it('resumes a session when given one', () => {
    const args = armArgs({ ...common, resume: 'session-1' });
    expect(args[args.indexOf('--resume') + 1]).toBe('session-1');
  });

  it('refuses a resume that is not a session id', () => {
    expect(() => armArgs({ ...common, resume: '' })).toThrow(/session/);
  });
});

describe('pluginManifestWithoutServers', () => {
  it('drops mcpServers and keeps everything else', () => {
    const manifest = { name: 'formio-ai', version: '1.0.0', mcpServers: { 'formio-mcp': {} } };
    expect(pluginManifestWithoutServers(manifest)).toEqual({ name: 'formio-ai', version: '1.0.0' });
  });
});

describe('invocations', () => {
  it('sends the prompt, then each turn in order as a resume', () => {
    expect(
      invocations({ prompt: 'Build it.', turns: ['Approve the plan.', 'Yes, save it.'] })
    ).toEqual([
      { message: 'Build it.', resume: false },
      { message: 'Approve the plan.', resume: true },
      { message: 'Yes, save it.', resume: true },
    ]);
  });

  it('sends the prompt alone when there are no turns', () => {
    expect(invocations({ prompt: 'Build it.' })).toEqual([{ message: 'Build it.', resume: false }]);
  });
});

describe('refusedTools', () => {
  const tools = [
    { name: 'form_get', annotations: { readOnlyHint: true, openWorldHint: true } },
    { name: 'form_create', annotations: { readOnlyHint: false, openWorldHint: true } },
    { name: 'project_get', annotations: { readOnlyHint: true, openWorldHint: false } },
    { name: 'project_set', annotations: { readOnlyHint: false, openWorldHint: false } },
  ];

  it('with a live project, refuses only the local project mapping', () => {
    expect(refusedTools({ tools, live: true })).toEqual(['project_set']);
  });

  it('without one, also refuses every tool that reads from a deployment', () => {
    expect(refusedTools({ tools, live: false })).toEqual(['form_get', 'project_set']);
  });
});

describe('liveGuard', () => {
  it('runs an eval that needs no project', () => {
    expect(liveGuard({ liveProject: undefined, resolvedProjectUrl: 'https://x.form.io' })).toEqual({
      run: true,
    });
  });

  it('skips a live-project eval, saying why, when FORMIO_LIVE_TEST_PROJECT is unset', () => {
    const guard = liveGuard({
      requires: 'live-project',
      liveProject: undefined,
      resolvedProjectUrl: 'https://x.form.io',
    });
    expect(guard).toEqual({
      run: false,
      reason: expect.stringMatching(/FORMIO_LIVE_TEST_PROJECT is not set/),
    });
  });

  it('skips a live-project eval when the workspace resolves to another project', () => {
    const guard = liveGuard({
      requires: 'live-project',
      liveProject: 'https://form.test/sandbox',
      resolvedProjectUrl: 'https://other.form.io',
    });
    expect(guard).toEqual({
      run: false,
      reason: expect.stringMatching(
        /resolves to https:\/\/other\.form\.io.*https:\/\/form\.test\/sandbox/
      ),
    });
  });

  it('runs a live-project eval when the workspace resolves to FORMIO_LIVE_TEST_PROJECT', () => {
    expect(
      liveGuard({
        requires: 'live-project',
        liveProject: 'https://form.test/sandbox/',
        resolvedProjectUrl: 'https://form.test/sandbox',
      })
    ).toEqual({ run: true });
  });
});

describe('missingFlags', () => {
  const help = REQUIRED_FLAGS.map((flag) => `  ${flag} <value>   does a thing`).join('\n');

  it('finds nothing missing when the help names every flag', () => {
    expect(missingFlags(help)).toEqual([]);
  });

  it('names a flag the CLI lacks', () => {
    const without = help
      .split('\n')
      .filter((line) => !line.includes('--plugin-dir'))
      .join('\n');
    expect(missingFlags(without)).toEqual(['--plugin-dir']);
  });

  it('does not count a flag that only appears inside another', () => {
    expect(missingFlags(help.replace('  --resume ', '  --resume-later '))).toContain('--resume');
  });
});

describe('readStream', () => {
  const lines = [
    {
      type: 'system',
      subtype: 'init',
      session_id: 's-1',
      model: 'claude-sonnet-5-5',
      mcp_servers: [{ name: 'formio-mcp', status: 'connected' }],
      skills: ['formio-form-builder'],
    },
    { type: 'assistant', message: { content: [{ type: 'text', text: 'Here is the plan.' }] } },
    {
      type: 'assistant',
      message: {
        content: [
          {
            type: 'tool_use',
            id: 't1',
            name: 'mcp__formio-mcp__form_create',
            input: { title: 'Contact' },
          },
        ],
      },
    },
    {
      type: 'user',
      message: {
        content: [
          {
            type: 'tool_result',
            tool_use_id: 't1',
            is_error: true,
            content: '[TOOL_DISABLED] form_create is disabled',
          },
        ],
      },
    },
    {
      type: 'result',
      session_id: 's-1',
      duration_ms: 1200,
      usage: {
        input_tokens: 100,
        output_tokens: 50,
        cache_read_input_tokens: 10,
        cache_creation_input_tokens: 5,
      },
      total_cost_usd: 0.01,
      result: 'Done.',
    },
  ].map((line) => JSON.stringify(line));

  it('reads the session, the reply text, the tool calls and the totals', () => {
    const stream = readStream(['not json', ...lines].join('\n'));
    expect(stream.sessionId).toBe('s-1');
    expect(stream.model).toBe('claude-sonnet-5-5');
    expect(stream.text).toBe('Here is the plan.');
    expect(stream.calls).toEqual([
      { name: 'mcp__formio-mcp__form_create', input: { title: 'Contact' } },
    ]);
    expect(stream.totalTokens).toBe(165);
    expect(stream.durationMs).toBe(1200);
    expect(stream.init).toMatchObject({
      mcp_servers: [{ name: 'formio-mcp' }],
      skills: ['formio-form-builder'],
    });
  });

  it('reports a stream with no result line', () => {
    expect(readStream(lines.slice(0, 2).join('\n')).sessionId).toBe('s-1');
    expect(readStream('').sessionId).toBeUndefined();
  });
});
