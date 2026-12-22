// The routing runner's pure parts: what a routing session is shown, how it is
// launched, and how its answer is read. A session sees each prompt's id, text
// and workspace context, and never the fields the grader judges it against.

export interface RoutingPrompt {
  id: string;
  prompt: string;
  context?: string;
}

/** The prompts as a routing session sees them: no expected skill, no exclusions. */
export function routingRequest(evals: readonly RoutingPrompt[]): RoutingPrompt[] {
  return evals.map(({ id, prompt, context }) =>
    context === undefined ? { id, prompt } : { id, prompt, context }
  );
}

export function batches<T>(items: readonly T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, index * size + size)
  );
}

const PRESSURE_NOTE =
  'A skill with an empty description is listed by name only: the client dropped its description to stay within its listing budget, so all you know of it is its name.';

/** The system prompt of a routing session: the routing rules and the listing it routes on. */
export function routingInstructions({
  profile,
  descriptions,
}: {
  profile: string;
  descriptions: Record<string, string>;
}): string {
  return [
    'You are measuring which installed skill a coding agent would activate for a request.',
    'The skills installed are exactly those in the listing below, keyed by skill name, with the description a client shows the agent.',
    'For each request independently, imagine it is the user\'s first message in a fresh session, in the workspace its "context" describes, with exactly these skills installed. Name the one skill whose description would activate, or "none" when no skill would.',
    'Judge only from the descriptions. Do not use tools, and do not explain.',
    'Answer with one JSON object mapping each request id to a skill name, {id: skill}, and nothing else.',
    ...(Object.values(descriptions).some((description) => description === '')
      ? [PRESSURE_NOTE]
      : []),
    '',
    `Listing (${profile}):`,
    JSON.stringify(descriptions, null, 2),
  ].join('\n');
}

/** The routing session's arguments: headless, with no MCP server, plugin or built-in tool. */
export function routingArgs({
  message,
  instructions,
  model,
}: {
  message: string;
  instructions: string;
  model?: string;
}): string[] {
  return [
    '-p',
    message,
    '--output-format',
    'json',
    '--strict-mcp-config',
    '--setting-sources',
    'project',
    '--tools',
    '',
    '--no-session-persistence',
    '--system-prompt',
    instructions,
    ...(model ? ['--model', model] : []),
  ];
}

export function routingMessage(prompts: readonly RoutingPrompt[]): string {
  return `Route each of these requests:\n\n${JSON.stringify(prompts, null, 2)}`;
}

export interface RoutingAnswer {
  choices: Record<string, string>;
  problems: string[];
}

function firstJsonObject(text: string): Record<string, unknown> | undefined {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fenced?.[1] ?? text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1);
  try {
    const value: unknown = JSON.parse(candidate);
    return value !== null && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : undefined;
  } catch {
    return undefined;
  }
}

/** Reads a session's `{id: skill}` answer. Every id it was asked and did not answer is a problem. */
export function parseRoutingAnswer(text: string, ids: readonly string[]): RoutingAnswer {
  const answer = firstJsonObject(text);
  if (!answer) {
    return { choices: {}, problems: ids.map((id) => `${id}: the answer held no JSON object`) };
  }
  const answered = ids.filter((id) => typeof answer[id] === 'string');
  return {
    choices: Object.fromEntries(answered.map((id) => [id, answer[id] as string])),
    problems: ids
      .filter((id) => !answered.includes(id))
      .map((id) => `${id}: the answer gave no answer for it`),
  };
}

export interface RoutingResult {
  text: string;
  models: string[];
  costUsd: number;
}

/** Reads one `--output-format json` routing session: its answer, the models that ran, its cost. */
export function readRoutingResult(stdout: string): RoutingResult {
  try {
    const value = JSON.parse(stdout) as {
      result?: unknown;
      modelUsage?: Record<string, unknown>;
      total_cost_usd?: unknown;
    };
    return {
      text: typeof value.result === 'string' ? value.result : '',
      models: Object.keys(value.modelUsage ?? {}),
      costUsd: typeof value.total_cost_usd === 'number' ? value.total_cost_usd : 0,
    };
  } catch {
    return { text: '', models: [], costUsd: 0 };
  }
}
