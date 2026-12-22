// The skill runner's pure parts: the MCP server a run connects to, the CLI
// arguments for each arm, the order of its messages, and which evals may run.

export const SERVER_NAME = 'formio-mcp';
export const LIVE_TARGET_VARIABLE = 'FORMIO_LIVE_TEST_PROJECT';

export interface McpServerConfig {
  command: string;
  args: string[];
  env: Record<string, string>;
}

/**
 * The run's only MCP server: the one built from this commit, read-only, so no
 * eval can write to a deployment whatever the skill does.
 */
export function mcpConfig({
  serverEntry,
  disabledTools,
  command = 'node',
}: {
  serverEntry: string;
  disabledTools: readonly string[];
  command?: string;
}): { mcpServers: Record<string, McpServerConfig> } {
  return {
    mcpServers: {
      [SERVER_NAME]: {
        command,
        args: [serverEntry],
        env: {
          FORMIO_READ_ONLY: 'true',
          ...(disabledTools.length ? { FORMIO_DISABLED_TOOLS: disabledTools.join(',') } : {}),
        },
      },
    },
  };
}

export interface ToolAnnotations {
  readOnlyHint?: boolean;
  openWorldHint?: boolean;
}

/**
 * The tools a run refuses beyond FORMIO_READ_ONLY's. `project_set` always: the
 * runner fixes the workspace's project itself, and a mapping would land in the
 * maintainer's own ~/.formio/projects.json. Without a live project, also every
 * tool that reads from a deployment, since a read would start a portal login.
 */
export function refusedTools({
  tools,
  live,
}: {
  tools: readonly { name: string; annotations?: ToolAnnotations }[];
  live: boolean;
}): string[] {
  return tools
    .filter(
      ({ name, annotations }) =>
        name === 'project_set' ||
        (!live && annotations?.readOnlyHint === true && annotations?.openWorldHint === true)
    )
    .map(({ name }) => name)
    .sort();
}

/** The local plugin's manifest with its server removed: the plugin contributes skills only. */
export function pluginManifestWithoutServers(
  manifest: Record<string, unknown>
): Record<string, unknown> {
  return Object.fromEntries(Object.entries(manifest).filter(([key]) => key !== 'mcpServers'));
}

export function armArgs({
  prompt,
  mcpConfigPath,
  instructions,
  pluginDir,
  resume,
  model,
}: {
  prompt: string;
  mcpConfigPath: string;
  instructions: string;
  pluginDir?: string;
  resume?: string;
  model?: string;
}): string[] {
  if (resume !== undefined && !resume) {
    throw new Error('a follow-up turn needs the session id of the run it continues');
  }
  return [
    '-p',
    prompt,
    '--output-format',
    'stream-json',
    '--verbose',
    '--strict-mcp-config',
    '--mcp-config',
    mcpConfigPath,
    '--setting-sources',
    'project',
    '--permission-mode',
    'acceptEdits',
    '--allowedTools',
    ...ALLOWED_TOOLS,
    '--append-system-prompt',
    instructions,
    ...(pluginDir ? ['--plugin-dir', pluginDir, '--add-dir', pluginDir] : []),
    ...(resume ? ['--resume', resume] : []),
    ...(model ? ['--model', model] : []),
  ];
}

/**
 * Allowed without a prompt: this commit's Form.io tools, loading a skill, and reading. Edits
 * inside the workspace are accepted by the permission mode; anything else, such as a shell
 * command, is refused, since a headless run has no one to ask.
 */
export const ALLOWED_TOOLS: readonly string[] = [
  `mcp__${SERVER_NAME}`,
  'Skill',
  'Read',
  'Glob',
  'Grep',
];

/** Told to both arms alike: where the run's files go. */
export const WORKSPACE_INSTRUCTIONS =
  'Your working directory is the workspace for this task. Write every file the task produces under it. Where the request names a directory under /tmp for the application or its output, or says files are "in the outputs directory you were given", use the working directory instead. Files the request names by a repository path are at that path relative to the working directory.';

export interface Invocation {
  message: string;
  resume: boolean;
}

/** The prompt, then each follow-up turn in order, each resuming the session. */
export function invocations({
  prompt,
  turns = [],
}: {
  prompt: string;
  turns?: readonly string[];
}): Invocation[] {
  return [
    { message: prompt, resume: false },
    ...turns.map((message) => ({ message, resume: true })),
  ];
}

export type Guard = { run: true } | { run: false; reason: string };

function sameProject(a: string, b: string): boolean {
  return a.replace(/\/+$/, '') === b.replace(/\/+$/, '');
}

/** Whether an eval may run: a live-project eval only against FORMIO_LIVE_TEST_PROJECT. */
export function liveGuard({
  requires,
  liveProject,
  resolvedProjectUrl,
}: {
  requires?: string;
  liveProject: string | undefined;
  resolvedProjectUrl: string | undefined;
}): Guard {
  if (requires !== 'live-project') {
    return { run: true };
  }
  if (!liveProject) {
    return { run: false, reason: `needs a live project, and ${LIVE_TARGET_VARIABLE} is not set` };
  }
  if (!resolvedProjectUrl || !sameProject(resolvedProjectUrl, liveProject)) {
    return {
      run: false,
      reason: `the workspace resolves to ${resolvedProjectUrl ?? 'no project'}, not ${LIVE_TARGET_VARIABLE} (${liveProject})`,
    };
  }
  return { run: true };
}
