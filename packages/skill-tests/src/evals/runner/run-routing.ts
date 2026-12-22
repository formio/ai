// `pnpm eval:routing --profile <profile>`: snapshot the listing, route every
// prompt through headless Claude Code sessions that see only the descriptions,
// write choices.json, and grade. Runs on the maintainer's own Claude Code login.

import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import {
  ARTIFACTS_ROOT,
  EVALS_ROOT,
  checkCli,
  grade,
  iterationNumber,
  pool,
  run,
} from './process.js';
import {
  RoutingAnswer,
  RoutingPrompt,
  batches,
  parseRoutingAnswer,
  readRoutingResult,
  routingArgs,
  routingInstructions,
  routingMessage,
  routingRequest,
} from './routing.js';

const HARNESS = 'skill-routing';
const PRESSURE = 'core-pressure';

interface RoutingEval extends RoutingPrompt {
  profiles?: Record<string, unknown>;
}

const { values } = parseArgs({
  options: {
    profile: { type: 'string', default: 'core' },
    iteration: { type: 'string' },
    batch: { type: 'string', default: '8' },
    model: { type: 'string' },
    concurrency: { type: 'string', default: '4' },
  },
});

async function routeBatch({
  prompts,
  instructions,
  cwd,
  model,
}: {
  prompts: RoutingPrompt[];
  instructions: string;
  cwd: string;
  model?: string;
}): Promise<RoutingAnswer & { models: string[]; costUsd: number }> {
  const ids = prompts.map((prompt) => prompt.id);
  const args = routingArgs({
    message: routingMessage(routingRequest(prompts)),
    instructions,
    model,
  });
  const { code, stdout, stderr } = await run({ command: 'claude', args, cwd });
  if (code !== 0) {
    return {
      choices: {},
      problems: ids.map((id) => `${id}: the session failed: ${stderr.trim() || stdout.trim()}`),
      models: [],
      costUsd: 0,
    };
  }
  const { text, models, costUsd } = readRoutingResult(stdout);
  return { ...parseRoutingAnswer(text, ids), models, costUsd };
}

async function main(): Promise<void> {
  const profile = values.profile;
  const size = Number(values.batch);
  if (!Number.isInteger(size) || size < 1) {
    console.error(`--batch must be a positive whole number, not ${values.batch}`);
    process.exit(1);
  }
  const cliVersion = checkCli();
  const iteration = iterationNumber(join(ARTIFACTS_ROOT, HARNESS), values.iteration);
  const out = join(ARTIFACTS_ROOT, HARNESS, `iteration-${iteration}`, profile);

  if (grade({ harness: HARNESS, iteration, args: ['descriptions', '--profile', profile] }) !== 0) {
    process.exit(1);
  }
  const descriptions = JSON.parse(readFileSync(join(out, 'descriptions.json'), 'utf8')) as Record<
    string,
    string
  >;
  const instructions = routingInstructions({ profile, descriptions });
  const { evals } = JSON.parse(readFileSync(join(EVALS_ROOT, HARNESS, 'evals.json'), 'utf8')) as {
    evals: RoutingEval[];
  };
  const graded = profile === PRESSURE ? evals.filter((entry) => entry.profiles?.[PRESSURE]) : evals;

  // An empty directory outside the repository, so no CLAUDE.md or project skill reaches the session.
  const cwd = mkdtempSync(join(tmpdir(), 'formio-routing-'));
  console.log(
    `${cliVersion}: routing ${graded.length} prompts in ${profile}, iteration-${iteration}`
  );
  const concurrency = Number(values.concurrency);
  const groups = batches(graded, size);
  const outcomes = await pool({
    tasks: groups.map(
      (prompts) => () => routeBatch({ prompts, instructions, cwd, model: values.model })
    ),
    size: Number.isInteger(concurrency) && concurrency > 0 ? concurrency : 4,
  });
  const answers = outcomes.map((outcome, index) =>
    outcome.ok
      ? outcome.value
      : {
          choices: {},
          problems: groups[index].map(
            (prompt) => `${prompt.id}: the session could not run: ${String(outcome.error)}`
          ),
          models: [],
          costUsd: 0,
        }
  );
  rmSync(cwd, { recursive: true, force: true });

  const choices = Object.assign({}, ...answers.map((answer) => answer.choices)) as Record<
    string,
    string
  >;
  const problems = answers.flatMap((answer) => answer.problems);
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'choices.json'), `${JSON.stringify(choices, null, 2)}\n`);
  writeFileSync(
    join(out, 'run.json'),
    `${JSON.stringify(
      {
        cliVersion,
        model: values.model ?? 'default',
        models: [...new Set(answers.flatMap((answer) => answer.models))].sort(),
        costUsd: answers.reduce((total, answer) => total + answer.costUsd, 0),
        batch: size,
        problems,
      },
      null,
      2
    )}\n`
  );
  problems.forEach((problem) => console.error(`  unanswered ${problem}`));
  process.exit(grade({ harness: HARNESS, iteration, args: ['--profile', profile] }));
}

await main();
