// `pnpm eval:tools` — sends each tool-selection case to one or more Claude models,
// with this commit's tools/list and instructions, and grades the call each model makes.
//
// Runs locally on the maintainer's own ANTHROPIC_API_KEY. No workflow runs it, and the
// repository holds no model secret. See README.md for when to run it.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import Anthropic from '@anthropic-ai/sdk';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import type { Tool } from '@modelcontextprotocol/sdk/types.js';
import { createServer } from '../../src/server.js';
import {
  gradeCase,
  isLookedPast,
  type ToolCall,
  type ToolSelectionCase,
  type ToolSelectionSuite,
  type Verdict,
} from './grade.js';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../../../..');

export const DEFAULT_MODELS = ['claude-sonnet-5-5', 'claude-haiku-5-5'];
const MAX_TOKENS = 16000;
// A preflight, two reads, and the call that is graded.
const MAX_TURNS = 4;
const CONCURRENCY = 4;

// What a preflight call is answered with: the shared context's project, resolved.
const PREFLIGHT_RESULT = JSON.stringify({
  status: 'ok',
  cwd: '/workspace/app',
  cwdSource: 'argument',
  projectUrl: 'https://examples.form.io',
  baseUrl: 'https://api.form.io',
  projectUrlSource: 'mapping',
  baseUrlSource: 'derived',
});

interface Surface {
  tools: Anthropic.Tool[];
  instructions: string;
}

/** This commit's tools/list and instructions, read from an in-process server. */
async function readSurface(): Promise<Surface> {
  const server = createServer({});
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await server.connect(serverTransport);
  const client = new Client({ name: 'tool-selection-eval', version: '0.0.0' });
  await client.connect(clientTransport);
  const { tools } = await client.listTools();
  const instructions = client.getInstructions() ?? '';
  await client.close();
  return { tools: tools.map(toAnthropicTool), instructions };
}

export function toAnthropicTool(tool: Tool): Anthropic.Tool {
  return {
    name: tool.name,
    description: tool.description ?? '',
    input_schema: tool.inputSchema as Anthropic.Tool.InputSchema,
  };
}

/** The user message for a case: its context (or the suite's), then the request. */
export function userMessage(suite: ToolSelectionSuite, testCase: ToolSelectionCase): string {
  return [testCase.context ?? suite.context, testCase.prompt].filter(Boolean).join('\n\n');
}

/** What the runner answers a looked-past call with: the case's own read, or the project. */
export function lookupResult({
  name,
  testCase,
}: {
  name: string;
  testCase: ToolSelectionCase;
}): string {
  const reads = testCase.reads ?? {};
  return Object.hasOwn(reads, name) ? JSON.stringify(reads[name]) : PREFLIGHT_RESULT;
}

export interface CaseResult extends Verdict {
  id: string;
  calls: ToolCall[];
  stopReason: string | null;
}

interface RunCaseInput {
  client: Anthropic;
  model: string;
  surface: Surface;
  suite: ToolSelectionSuite;
  testCase: ToolSelectionCase;
}

async function runCase({
  client,
  model,
  surface,
  suite,
  testCase,
}: RunCaseInput): Promise<CaseResult> {
  const messages: Anthropic.MessageParam[] = [
    { role: 'user', content: userMessage(suite, testCase) },
  ];
  const calls: ToolCall[] = [];
  let stopReason: string | null = null;

  for (let turn = 0; turn < MAX_TURNS; turn += 1) {
    const response = await client.messages.create({
      model,
      max_tokens: MAX_TOKENS,
      // The tools and instructions are the same for every case, so they are cached.
      system: [{ type: 'text', text: surface.instructions, cache_control: { type: 'ephemeral' } }],
      tools: surface.tools,
      messages,
    });
    stopReason = response.stop_reason;
    const uses = response.content.filter(
      (block): block is Anthropic.ToolUseBlock => block.type === 'tool_use'
    );
    calls.push(...uses.map(({ name, input }) => ({ name, input })));

    // Continue only while every call is one the grader looks past.
    const onlyLookups = uses.length > 0 && uses.every((use) => isLookedPast(use, testCase));
    if (response.stop_reason !== 'tool_use' || !onlyLookups) {
      break;
    }
    messages.push(
      { role: 'assistant', content: response.content },
      {
        role: 'user',
        content: uses.map((use) => ({
          type: 'tool_result' as const,
          tool_use_id: use.id,
          content: lookupResult({ name: use.name, testCase }),
        })),
      }
    );
  }

  const verdict: Verdict =
    stopReason === 'refusal'
      ? { pass: false, reason: 'the model refused' }
      : gradeCase({ testCase, calls });
  return { id: testCase.id, ...verdict, calls, stopReason };
}

/** A case whose request failed after the SDK's retries, recorded so the other cases still report. */
export function failedCase({ id, error }: { id: string; error: unknown }): CaseResult {
  const message = error instanceof Error ? error.message : String(error);
  return { id, pass: false, reason: `the request failed: ${message}`, calls: [], stopReason: null };
}

export interface MapWithConcurrencyOptions<T, R> {
  items: readonly T[];
  limit: number;
  run: (item: T) => Promise<R>;
}

export async function mapWithConcurrency<T, R>({
  items,
  limit,
  run,
}: MapWithConcurrencyOptions<T, R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await run(items[index]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

function readSuite(): ToolSelectionSuite {
  return JSON.parse(readFileSync(join(here, 'cases.json'), 'utf8')) as ToolSelectionSuite;
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      model: { type: 'string', multiple: true },
      case: { type: 'string', multiple: true },
    },
    strict: true,
  });

  if (!process.env.ANTHROPIC_API_KEY) {
    process.stderr.write(
      'pnpm eval:tools needs ANTHROPIC_API_KEY: export your own key, or set it in .env at the repository root. No request was sent.\n'
    );
    process.exit(1);
  }

  const models = values.model ?? DEFAULT_MODELS;
  const suite = readSuite();
  const cases = values.case
    ? suite.cases.filter(({ id }) => values.case?.includes(id))
    : suite.cases;
  if (cases.length === 0) {
    process.stderr.write(`No case matches ${values.case?.join(', ')}.\n`);
    process.exit(2);
  }

  const surface = await readSurface();
  const client = new Anthropic();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const outDir = join(repoRoot, '.eval-artifacts/tool-selection', stamp);
  mkdirSync(outDir, { recursive: true });

  for (const model of models) {
    const results = await mapWithConcurrency({
      items: cases,
      limit: CONCURRENCY,
      run: (testCase) =>
        runCase({ client, model, surface, suite, testCase }).catch((error: unknown) =>
          failedCase({ id: testCase.id, error })
        ),
    });
    const passed = results.filter(({ pass }) => pass).length;
    const report = {
      model,
      settings: { maxTokens: MAX_TOKENS, maxTurns: MAX_TURNS, thinking: 'model default' },
      cases: results.length,
      passed,
      passRate: passed / results.length,
      results,
    };
    writeFileSync(join(outDir, `${model}.json`), `${JSON.stringify(report, null, 2)}\n`);
    process.stdout.write(`${model}: ${passed}/${results.length} passed\n`);
    for (const { id, reason } of results.filter(({ pass }) => !pass)) {
      process.stdout.write(`  ✗ ${id}: ${reason}\n`);
    }
  }
  process.stdout.write(`Results: ${outDir}\n`);
}

const invokedDirectly =
  process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  main().catch((error: unknown) => {
    process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`);
    process.exit(1);
  });
}
