// The runners' side effects: spawning the CLI and the graders, and finding the
// next iteration. Kept apart from the pure modules the tests cover.

import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { missingFlags } from './cli.js';

export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../../../..');
export const EVALS_ROOT = join(REPO_ROOT, 'packages/skill-tests/evals');
export const ARTIFACTS_ROOT = join(REPO_ROOT, '.eval-artifacts');

export interface Captured {
  code: number;
  stdout: string;
  stderr: string;
}

export interface RunOptions {
  command: string;
  args: readonly string[];
  cwd: string;
  env?: NodeJS.ProcessEnv;
}

/** Runs a command to completion, capturing its output. stdin is closed. */
export function run({ command, args, cwd, env = process.env }: RunOptions): Promise<Captured> {
  return new Promise((done, fail) => {
    const child = spawn(command, args, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] });
    const stdout: Buffer[] = [];
    const stderr: Buffer[] = [];
    child.stdout.on('data', (chunk: Buffer) => stdout.push(chunk));
    child.stderr.on('data', (chunk: Buffer) => stderr.push(chunk));
    child.on('error', fail);
    child.on('close', (code) =>
      done({
        code: code ?? 1,
        stdout: Buffer.concat(stdout).toString('utf8'),
        stderr: Buffer.concat(stderr).toString('utf8'),
      })
    );
  });
}

/** The CLI's version, after checking it offers every flag the runners pass. Exits otherwise. */
export function checkCli(): string {
  const help = spawnSync('claude', ['--help'], { encoding: 'utf8' });
  if (help.error || help.status !== 0) {
    console.error('The Claude Code CLI (`claude`) is not on PATH. Install it and log in first.');
    process.exit(1);
  }
  const missing = missingFlags(help.stdout);
  if (missing.length) {
    console.error(
      `This Claude Code CLI does not offer ${missing.join(', ')}, which the runner needs. Update it with \`claude update\`.`
    );
    process.exit(1);
  }
  return spawnSync('claude', ['--version'], { encoding: 'utf8' }).stdout.trim();
}

export function commit(): string {
  return spawnSync('git', ['rev-parse', 'HEAD'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  }).stdout.trim();
}

/** The iteration to write: the one named, or one past the highest that exists. */
/** Whether the plugin's skills or manifest differ from the commit a run records. */
export function uncommittedSkillChanges(): boolean {
  const result = spawnSync('git', ['status', '--porcelain', '--', 'plugins/formio-ai'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });
  return result.stdout.trim() !== '';
}

export function iterationNumber(harnessArtifacts: string, named: string | undefined): number {
  if (named !== undefined) {
    const parsed = Number(named);
    if (!Number.isInteger(parsed) || parsed < 1) {
      console.error(`--iteration must be a positive whole number, not ${named}`);
      process.exit(1);
    }
    return parsed;
  }
  const existing = existsSync(harnessArtifacts)
    ? readdirSync(harnessArtifacts)
        .map((entry) => /^iteration-(\d+)$/.exec(entry)?.[1])
        .filter((match): match is string => match !== undefined)
        .map(Number)
    : [];
  return Math.max(0, ...existing) + 1;
}

export interface GradeOptions {
  harness: string;
  iteration: number;
  args?: readonly string[];
}

/** Runs a harness's grade.py for one iteration, printing its report. */
export function grade({ harness, iteration, args = [] }: GradeOptions): number {
  const result = spawnSync('python3', [join(EVALS_ROOT, harness, 'grade.py'), ...args], {
    cwd: REPO_ROOT,
    env: { ...process.env, ITERATION: `iteration-${iteration}` },
    stdio: 'inherit',
  });
  return result.status ?? 1;
}

export type Settled<T> = { ok: true; value: T } | { ok: false; error: unknown };

export interface PoolOptions<T> {
  tasks: (() => Promise<T>)[];
  size: number;
}

/**
 * Runs tasks with at most `size` in flight, keeping their order in the result. Each
 * task settles on its own, so one that throws leaves the others to finish and be graded.
 */
export async function pool<T>({ tasks, size }: PoolOptions<T>): Promise<Settled<T>[]> {
  const results: Settled<T>[] = [];
  const queue = tasks.map((task, index) => ({ task, index }));
  const worker = async (): Promise<void> => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      results[next.index] = await next.task().then(
        (value): Settled<T> => ({ ok: true, value }),
        (error: unknown): Settled<T> => ({ ok: false, error })
      );
    }
  };
  await Promise.all(Array.from({ length: Math.min(size, tasks.length) }, worker));
  return results;
}
