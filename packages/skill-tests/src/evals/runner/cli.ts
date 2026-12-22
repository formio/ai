// What the eval runners need from the Claude Code CLI, and how they read what it
// prints. Pure: the runners do the spawning.

/** Every flag either runner passes. The runner refuses to start without one. */
export const REQUIRED_FLAGS: readonly string[] = [
  '--print',
  '--output-format',
  '--verbose',
  '--strict-mcp-config',
  '--mcp-config',
  '--plugin-dir',
  '--add-dir',
  '--setting-sources',
  '--resume',
  '--permission-mode',
  '--allowedTools',
  '--append-system-prompt',
  '--system-prompt',
  '--tools',
  '--no-session-persistence',
  '--model',
];

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** The required flags `claude --help` does not list. */
export function missingFlags(helpText: string): string[] {
  return REQUIRED_FLAGS.filter(
    (flag) => !new RegExp(`(^|[\\s,])${escapeRegExp(flag)}(?=[\\s,=]|$)`, 'm').test(helpText)
  );
}

export interface ToolCall {
  name: string;
  input: unknown;
}

export interface StreamSummary {
  sessionId?: string;
  model?: string;
  /** The session's `system`/`init` line: the tools, servers and skills it loaded. */
  init?: Record<string, unknown>;
  /** Every assistant text block, in order. */
  text: string;
  calls: ToolCall[];
  totalTokens: number;
  durationMs: number;
  costUsd: number;
}

type Line = Record<string, unknown>;

function parseLine(line: string): Line[] {
  try {
    const value: unknown = JSON.parse(line);
    return value !== null && typeof value === 'object' ? [value as Line] : [];
  } catch {
    return [];
  }
}

function contentBlocks(line: Line): Line[] {
  const message = line.message as { content?: unknown } | undefined;
  return Array.isArray(message?.content) ? (message.content as Line[]) : [];
}

function numberOr(value: unknown, fallback = 0): number {
  return typeof value === 'number' ? value : fallback;
}

function usageTokens(usage: unknown): number {
  const counts = (usage ?? {}) as Record<string, unknown>;
  return [
    'input_tokens',
    'output_tokens',
    'cache_read_input_tokens',
    'cache_creation_input_tokens',
  ].reduce((total, key) => total + numberOr(counts[key]), 0);
}

/** Reads one `--output-format stream-json` run. Lines that are not JSON are skipped. */
export function readStream(stdout: string): StreamSummary {
  const lines = stdout.split('\n').flatMap(parseLine);
  const init = lines.find((line) => line.type === 'system' && line.subtype === 'init');
  const result = lines.find((line) => line.type === 'result');
  const assistantBlocks = lines.filter((line) => line.type === 'assistant').flatMap(contentBlocks);
  const sessionId = (result?.session_id ?? init?.session_id) as string | undefined;
  return {
    sessionId,
    model: init?.model as string | undefined,
    init,
    text: assistantBlocks
      .filter((block) => block.type === 'text')
      .map((block) => String(block.text))
      .join('\n\n'),
    calls: assistantBlocks
      .filter((block) => block.type === 'tool_use')
      .map((block) => ({ name: String(block.name), input: block.input })),
    totalTokens: usageTokens(result?.usage),
    durationMs: numberOr(result?.duration_ms),
    costUsd: numberOr(result?.total_cost_usd),
  };
}
