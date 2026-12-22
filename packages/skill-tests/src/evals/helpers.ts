// Shared paths and readers for the eval-format suites.
//
// Every harness lives at packages/skill-tests/evals/<harness>/, with an
// evals.json that validates against packages/skill-tests/evals/evals.schema.json.

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { repoRoot } from '../skill-descriptions/helpers.js';

export const EVALS_ROOT = join(repoRoot, 'packages/skill-tests/evals');
export const SCHEMA_PATH = join(EVALS_ROOT, 'evals.schema.json');
export const ROUTING_HARNESS = 'skill-routing';

export function harnessNames(): string[] {
  return readdirSync(EVALS_ROOT)
    .filter((entry) => statSync(join(EVALS_ROOT, entry)).isDirectory())
    .filter((entry) => !entry.startsWith('_') && entry !== '__pycache__')
    .sort();
}

export function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, 'utf8'));
}

export function evalsFile(harness: string): string {
  return join(EVALS_ROOT, harness, 'evals.json');
}

export function hasFile(harness: string, file: string): boolean {
  return existsSync(join(EVALS_ROOT, harness, file));
}
