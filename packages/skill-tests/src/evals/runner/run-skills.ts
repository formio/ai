// `pnpm eval:skills <harness>`: run a functional harness end to end. For each eval
// and arm, seed a workspace outside the repository, run headless Claude Code in
// it (the with-skill arm loads this commit's skills, the baseline loads none),
// send the eval's follow-up turns, record the transcript and timing beside the
// arm, and grade. The only MCP server is this commit's, read-only. Runs on the
// maintainer's own Claude Code login.

import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { StreamSummary, readStream } from './cli.js';
import { copyResolved } from './copy.js';
import {
  ARTIFACTS_ROOT,
  EVALS_ROOT,
  REPO_ROOT,
  checkCli,
  commit,
  uncommittedSkillChanges,
  grade,
  iterationNumber,
  pool,
  run,
} from './process.js';
import {
  LIVE_TARGET_VARIABLE,
  SERVER_NAME,
  WORKSPACE_INSTRUCTIONS,
  armArgs,
  refusedTools,
  invocations,
  liveGuard,
  mcpConfig,
  pluginManifestWithoutServers,
} from './skills.js';

const PLUGIN_ROOT = join(REPO_ROOT, 'plugins/formio-ai');
const SERVER_ROOT = join(PLUGIN_ROOT, 'server');
const SDK_ROOT = join(PLUGIN_ROOT, 'node_modules/@modelcontextprotocol/sdk/dist/esm');
const WORK_ROOT = join(tmpdir(), 'formio-evals');
// A project for a run with no live project: every tool that would reach it is refused.
const PLACEHOLDER_PROJECT = 'https://formio-eval-placeholder.form.io';
const PROJECT_FILE = 'formio.json';
const ARMS = { with_skill: 'with', without_skill: 'without' } as const;
type ArmDirectory = keyof typeof ARMS;

interface FunctionalEval {
  id: string | number;
  name: string;
  prompt: string;
  files?: string[];
  fixture?: string;
  turns?: string[];
  requires?: string;
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    iteration: { type: 'string' },
    eval: { type: 'string', multiple: true },
    arm: { type: 'string' },
    model: { type: 'string' },
    concurrency: { type: 'string', default: '2' },
    'dry-run': { type: 'boolean', default: false },
  },
});

interface Connected {
  tools: { name: string; annotations?: Record<string, unknown> }[];
  resolve(cwd: string): Promise<string | undefined>;
  close(): Promise<void>;
}

// The server and SDK the plugin ships, imported in-process: the tool list and the
// resolver are this commit's, and nothing here reaches a deployment.
async function connectServer(): Promise<Connected> {
  const { createServer } = (await import(pathToFileURL(join(SERVER_ROOT, 'server.js')).href)) as {
    createServer(config: object): {
      connect(transport: unknown): Promise<void>;
      close(): Promise<void>;
    };
  };
  const { Client } = (await import(pathToFileURL(join(SDK_ROOT, 'client/index.js')).href)) as {
    Client: new (info: object) => {
      connect(transport: unknown): Promise<void>;
      listTools(): Promise<{ tools: Connected['tools'] }>;
      callTool(request: object): Promise<{ structuredContent?: { projectUrl?: string } }>;
      close(): Promise<void>;
    };
  };
  const { InMemoryTransport } = (await import(
    pathToFileURL(join(SDK_ROOT, 'inMemory.js')).href
  )) as {
    InMemoryTransport: { createLinkedPair(): [unknown, unknown] };
  };
  const server = createServer({});
  const client = new Client({ name: 'formio-skill-evals', version: '0.0.0' });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  const { tools } = await client.listTools();
  return {
    tools,
    resolve: async (cwd) =>
      (await client.callTool({ name: 'project_get', arguments: { cwd } })).structuredContent
        ?.projectUrl,
    close: async () => {
      await client.close();
      await server.close();
    },
  };
}

/**
 * The local plugin's skills behind a manifest with no server, so the run's MCP config is
 * the only one. Each run gets its own copy, beside its workspaces, so a second run cannot
 * replace it while this run's sessions still load it.
 */
function pluginCopy(workDir: string): string {
  const dir = join(workDir, 'plugin');
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(join(dir, '.claude-plugin'), { recursive: true });
  const manifest = JSON.parse(
    readFileSync(join(PLUGIN_ROOT, '.claude-plugin/plugin.json'), 'utf8')
  ) as Record<string, unknown>;
  writeFileSync(
    join(dir, '.claude-plugin/plugin.json'),
    JSON.stringify(pluginManifestWithoutServers(manifest), null, 2)
  );
  // The manifest names files under assets/, such as its icon.
  ['skills', 'assets']
    .filter((entry) => existsSync(join(PLUGIN_ROOT, entry)))
    .forEach((entry) =>
      copyResolved({ source: join(PLUGIN_ROOT, entry), target: join(dir, entry) })
    );
  return dir;
}

/** Copies the fixture and the named input files in, and fixes the workspace's project. */
function seedWorkspace({
  workspace,
  harness,
  entry,
  projectUrl,
}: {
  workspace: string;
  harness: string;
  entry: FunctionalEval;
  projectUrl: string;
}): boolean {
  rmSync(workspace, { recursive: true, force: true });
  mkdirSync(workspace, { recursive: true });
  if (entry.fixture) {
    copyResolved({
      source: join(EVALS_ROOT, harness, 'fixtures', entry.fixture),
      target: workspace,
    });
  }
  (entry.files ?? []).forEach((file) => {
    const fromHarness = join(EVALS_ROOT, harness, file);
    const source = existsSync(fromHarness) ? fromHarness : resolve(REPO_ROOT, file);
    const target = join(workspace, relative(REPO_ROOT, source));
    mkdirSync(join(target, '..'), { recursive: true });
    copyResolved({ source, target });
  });
  const fixtureHasProject = existsSync(join(workspace, PROJECT_FILE));
  if (!fixtureHasProject) {
    writeFileSync(join(workspace, PROJECT_FILE), `${JSON.stringify({ projectUrl }, null, 2)}\n`);
  }
  return !fixtureHasProject;
}

function saveOutputs({
  armDir,
  workspace,
  streams,
  rawLines,
  wroteProject,
  timing,
}: {
  armDir: string;
  workspace: string;
  streams: StreamSummary[];
  rawLines: string[];
  wroteProject: boolean;
  timing: Record<string, unknown>;
}): void {
  const outputs = join(armDir, 'outputs');
  rmSync(outputs, { recursive: true, force: true });
  mkdirSync(outputs, { recursive: true });
  copyResolved({
    source: workspace,
    target: join(outputs, 'workspace'),
    skip: (source) => /[/\\](node_modules|\.git)([/\\]|$)/.test(source),
  });
  if (wroteProject) {
    rmSync(join(outputs, 'workspace', PROJECT_FILE), { force: true });
  }
  writeFileSync(join(outputs, 'transcript.jsonl'), rawLines.join('\n'));
  streams.forEach((stream, index) =>
    writeFileSync(join(outputs, `turn-${index + 1}.md`), `${stream.text}\n`)
  );
  writeFileSync(
    join(outputs, 'transcript.md'),
    streams.map((stream, index) => `## Turn ${index + 1}\n\n${stream.text}\n`).join('\n')
  );
  writeFileSync(join(armDir, 'timing.json'), `${JSON.stringify(timing, null, 2)}\n`);
}

function describeInit(stream: StreamSummary): string {
  const init = stream.init ?? {};
  const servers = Array.isArray(init.mcp_servers)
    ? (init.mcp_servers as { name?: string; status?: string }[]).map(
        (server) => `${server.name}:${server.status}`
      )
    : [];
  const skills = Array.isArray(init.skills) ? (init.skills as unknown[]).map(String) : [];
  const plugins = Array.isArray(init.plugins)
    ? (init.plugins as { name?: string }[]).map((plugin) => String(plugin.name))
    : [];
  return `model ${stream.model ?? '?'}; servers [${servers.join(', ')}]; plugins [${plugins.join(', ')}]; skills [${skills.join(', ')}]`;
}

async function runArm({
  label,
  armDir,
  workspace,
  entry,
  mcpConfigPath,
  pluginDir,
  wroteProject,
  provenance,
}: {
  label: string;
  armDir: string;
  workspace: string;
  entry: FunctionalEval;
  mcpConfigPath: string;
  pluginDir?: string;
  wroteProject: boolean;
  provenance: Record<string, unknown>;
}): Promise<void> {
  const started = Date.now();
  const streams: StreamSummary[] = [];
  const rawLines: string[] = [];
  for (const step of invocations({ prompt: entry.prompt, turns: entry.turns })) {
    const resume = step.resume ? streams.at(-1)?.sessionId : undefined;
    if (step.resume && !resume) {
      console.error(
        `${label}: the previous turn reported no session, so the follow-up turns were not sent`
      );
      break;
    }
    const args = armArgs({
      prompt: step.message,
      mcpConfigPath,
      instructions: WORKSPACE_INSTRUCTIONS,
      pluginDir,
      resume,
      model: values.model,
    });
    const { code, stdout, stderr } = await run({ command: 'claude', args, cwd: workspace });
    const stream = readStream(stdout);
    if (!streams.length) {
      console.log(`${label}: ${describeInit(stream)}`);
    }
    streams.push(stream);
    rawLines.push(stdout.trimEnd());
    if (code !== 0) {
      console.error(`${label}: turn ${streams.length} exited ${code}: ${stderr.trim()}`);
      break;
    }
  }
  const durationMs = Date.now() - started;
  saveOutputs({
    armDir,
    workspace,
    streams,
    rawLines,
    wroteProject,
    timing: {
      total_tokens: streams.reduce((total, stream) => total + stream.totalTokens, 0),
      duration_ms: durationMs,
      total_duration_seconds: durationMs / 1000,
      cost_usd: streams.reduce((total, stream) => total + stream.costUsd, 0),
      turns: streams.length,
      model: streams[0]?.model ?? values.model ?? 'default',
      ...provenance,
    },
  });
  console.log(`${label}: done in ${Math.round(durationMs / 1000)}s`);
}

function chosenArms(arm: string | undefined): ArmDirectory[] {
  const all = Object.keys(ARMS) as ArmDirectory[];
  if (arm === undefined) {
    return all;
  }
  const matched = all.filter((dir) => ARMS[dir] === arm);
  if (!matched.length) {
    console.error(`--arm must be with or without, not ${arm}`);
    process.exit(1);
  }
  return matched;
}

async function main(): Promise<void> {
  const harness = positionals[0];
  if (
    !harness ||
    harness === 'skill-routing' ||
    !existsSync(join(EVALS_ROOT, harness, 'evals.json'))
  ) {
    console.error(
      'Usage: pnpm eval:skills <harness> [--iteration N] [--eval <id>] [--arm with|without] [--model <model>] [--concurrency N] [--dry-run]'
    );
    console.error(
      'A harness is a directory under packages/skill-tests/evals/ (for routing, use pnpm eval:routing).'
    );
    process.exit(1);
  }
  const concurrency = Number(values.concurrency);
  const arms = chosenArms(values.arm);
  const cliVersion = values['dry-run'] ? 'dry run' : checkCli();
  const revision = commit();
  const skillsChanged = uncommittedSkillChanges();
  const iteration = iterationNumber(join(ARTIFACTS_ROOT, harness), values.iteration);
  const iterationDir = join(ARTIFACTS_ROOT, harness, `iteration-${iteration}`);
  const workDir = join(WORK_ROOT, harness, `iteration-${iteration}`);
  const { evals } = JSON.parse(readFileSync(join(EVALS_ROOT, harness, 'evals.json'), 'utf8')) as {
    evals: FunctionalEval[];
  };
  const selected = values.eval?.length
    ? evals.filter((entry) => values.eval?.includes(String(entry.id)))
    : evals;

  const liveProject = process.env[LIVE_TARGET_VARIABLE];
  const projectUrl = liveProject || PLACEHOLDER_PROJECT;
  const server = await connectServer();
  const disabledTools = refusedTools({ tools: server.tools, live: Boolean(liveProject) });
  const pluginDir = arms.includes('with_skill') ? pluginCopy(workDir) : undefined;
  // The config lives with the workspaces, so a dry run claims no iteration under .eval-artifacts.
  mkdirSync(workDir, { recursive: true });
  const mcpConfigPath = join(workDir, 'mcp.json');
  writeFileSync(
    mcpConfigPath,
    `${JSON.stringify(mcpConfig({ serverEntry: join(SERVER_ROOT, 'stdio.js'), disabledTools, command: process.execPath }), null, 2)}\n`
  );
  console.log(
    `${cliVersion} at ${revision.slice(0, 12)}: ${harness} iteration-${iteration}, ${selected.length} evals, project ${projectUrl}, refusing writes and ${disabledTools.join(', ')}`
  );

  const tasks = (
    await Promise.all(
      selected.flatMap((entry) =>
        arms.map(async (arm) => {
          const runName = `eval-${entry.id}-${entry.name}`;
          const label = `${runName}/${arm}`;
          const workspace = join(workDir, runName, arm, 'workspace');
          const wroteProject = seedWorkspace({ workspace, harness, entry, projectUrl });
          const guard = liveGuard({
            requires: entry.requires,
            liveProject,
            resolvedProjectUrl: await server.resolve(workspace),
          });
          if (!guard.run) {
            console.log(`${label}: skipped, ${guard.reason}`);
            return [];
          }
          return [
            () =>
              runArm({
                label,
                armDir: join(iterationDir, runName, arm),
                workspace,
                entry,
                mcpConfigPath,
                pluginDir: arm === 'with_skill' ? pluginDir : undefined,
                wroteProject,
                provenance: {
                  cli_version: cliVersion,
                  commit: revision,
                  uncommitted_skill_changes: skillsChanged,
                  server: SERVER_NAME,
                  project: projectUrl,
                },
              }),
          ];
        })
      )
    )
  ).flat();
  await server.close();
  if (values['dry-run']) {
    console.log(`dry run: seeded ${tasks.length} runs under ${workDir}; no session started`);
    process.exit(0);
  }
  mkdirSync(iterationDir, { recursive: true });
  cpSync(mcpConfigPath, join(iterationDir, 'mcp.json'));
  const outcomes = await pool({
    tasks,
    size: Number.isInteger(concurrency) && concurrency > 0 ? concurrency : 2,
  });
  const failed = outcomes.filter((outcome) => !outcome.ok);
  outcomes.forEach((outcome, index) => {
    if (!outcome.ok) {
      console.error(`run ${index + 1} of ${outcomes.length} failed: ${String(outcome.error)}`);
    }
  });
  if (!tasks.length) {
    process.exit(1);
  }
  const graded = grade({ harness, iteration });
  process.exit(failed.length ? 1 : graded);
}

await main();
