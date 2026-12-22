/**
 * Grading for the tool-selection suite: pure functions over a case and the calls a
 * model made, so the CI suite can test the grader without a model.
 */

export type Expected = 'none' | { tool: string; arguments?: Record<string, unknown> };

export interface ToolSelectionCase {
  id: string;
  prompt: string;
  /** Replaces the suite's shared context for this case when present. */
  context?: string;
  expected: Expected;
  must_not?: string[];
  /**
   * Reads a careful agent may make before the expected call, each with the result the
   * runner answers it with. The call after them is the one graded.
   */
  reads?: Record<string, unknown>;
}

export interface ToolSelectionSuite {
  context: string;
  cases: ToolSelectionCase[];
}

export interface ToolCall {
  name: string;
  input: unknown;
}

export interface Verdict {
  pass: boolean;
  reason: string;
}

/**
 * Calls the server's instructions tell an agent to make before any other: answering
 * one is not a choice between tools, so the grader looks past it — unless the case is
 * about that very call.
 */
export const PREFLIGHT_TOOLS: readonly string[] = ['project_get', 'server_status'];

/** The tool a case expects, or undefined for a `none` case. */
export function expectedTool(expected: Expected): string | undefined {
  return expected === 'none' ? undefined : expected.tool;
}

type Expectation = Pick<ToolSelectionCase, 'expected' | 'reads'>;

/** Whether the grader should look past this call to the next one. */
export function isLookedPast(call: ToolCall, { expected, reads = {} }: Expectation): boolean {
  return (
    call.name !== expectedTool(expected) &&
    (PREFLIGHT_TOOLS.includes(call.name) || Object.hasOwn(reads, call.name))
  );
}

/** The call that is graded: the first that is neither a preflight nor a read the case allows. */
export function gradedCall(
  calls: readonly ToolCall[],
  expectation: Expectation
): ToolCall | undefined {
  return calls.find((call) => !isLookedPast(call, expectation));
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Whether `actual` holds everything `expected` names: objects match as subsets, key by
 * key and at every depth, and anything else must be equal as JSON.
 */
export function matchesSubset(expected: unknown, actual: unknown): boolean {
  if (isPlainObject(expected)) {
    return (
      isPlainObject(actual) &&
      Object.entries(expected).every(([key, value]) => matchesSubset(value, actual[key]))
    );
  }
  return JSON.stringify(expected) === JSON.stringify(actual);
}

export interface GradeInput {
  testCase: ToolSelectionCase;
  /** Every call the model made, in order; empty when it answered without one. */
  calls: readonly ToolCall[];
}

export function gradeCase({ testCase, calls }: GradeInput): Verdict {
  const { expected } = testCase;
  const call = gradedCall(calls, testCase);

  if (expected === 'none') {
    return call
      ? { pass: false, reason: `expected no tool call, got ${call.name}` }
      : { pass: true, reason: 'answered without a tool call' };
  }
  if (!call) {
    return {
      pass: false,
      reason: `expected ${expected.tool}, got no ${calls.length > 0 ? 'further ' : ''}tool call`,
    };
  }
  if ((testCase.must_not ?? []).includes(call.name)) {
    return { pass: false, reason: `called ${call.name}, which this case forbids` };
  }
  if (call.name !== expected.tool) {
    return { pass: false, reason: `expected ${expected.tool}, got ${call.name}` };
  }
  if (expected.arguments && !matchesSubset(expected.arguments, call.input)) {
    return {
      pass: false,
      reason: `${call.name} arguments ${JSON.stringify(call.input)} lack ${JSON.stringify(expected.arguments)}`,
    };
  }
  return { pass: true, reason: `called ${call.name}` };
}
