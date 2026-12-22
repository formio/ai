import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { FormioConfig } from './config.js';
import { toMcpError } from './mcp-responses.js';
import { ToolError } from './tool-errors.js';

/**
 * Read-only mode and the deny-list, enforced at registration.
 *
 * A restricted tool stays listed, with its description and schemas unchanged, and
 * refuses when called. Hiding it was the alternative, and every tool-calling skill
 * reads a missing Form.io tool as an unconnected server and sends the user to set one
 * up — for a server that is connected and doing what it was configured to do. A
 * refusal reaches the agent at the moment it tries the call, in the error contract it
 * already understands, and says why.
 */

export const READ_ONLY_VARIABLE = 'FORMIO_READ_ONLY';
export const DISABLED_TOOLS_VARIABLE = 'FORMIO_DISABLED_TOOLS';

type RestrictionVariable = typeof READ_ONLY_VARIABLE | typeof DISABLED_TOOLS_VARIABLE;

/** What `server_status` reports as `restrictions`. */
export interface RestrictionsReport {
  readOnly: boolean;
  /** Every tool refused by either control, sorted. */
  disabledTools: string[];
  /** Names in FORMIO_DISABLED_TOOLS that match no registered tool, as written. */
  unknownTools: string[];
}

interface ToolHints {
  readOnlyHint?: boolean;
  openWorldHint?: boolean;
}

/**
 * Whether a tool writes to a Form.io deployment, from its annotations: it is not
 * read-only and it talks to a system outside this process. `project_set` writes only
 * the local mapping, so a read-only server can still be pointed at a project.
 */
export function writesToDeployment(annotations: ToolHints | undefined): boolean {
  return annotations?.readOnlyHint === false && annotations?.openWorldHint === true;
}

export interface RestrictionInput {
  name: string;
  annotations: ToolHints | undefined;
  config: Pick<FormioConfig, 'readOnly' | 'disabledTools'>;
}

/** The variables that refuse one tool, in a fixed order; empty when it may run. */
export function restrictingVariables({
  name,
  annotations,
  config,
}: RestrictionInput): RestrictionVariable[] {
  const checks: Array<[RestrictionVariable, boolean]> = [
    [READ_ONLY_VARIABLE, config.readOnly === true && writesToDeployment(annotations)],
    [DISABLED_TOOLS_VARIABLE, (config.disabledTools ?? []).includes(name)],
  ];
  return checks.filter(([, applies]) => applies).map(([variable]) => variable);
}

/** The refusal, written for the agent to relay. It suggests no workaround. */
export function toolDisabledError(name: string, variables: readonly string[]): ToolError {
  const which = variables.join(' and ');
  const that = variables.length > 1 ? 'those variables' : 'that variable';
  return new ToolError({
    code: 'TOOL_DISABLED',
    message: `${name} is disabled on this server by ${which}. The person who configured the Form.io MCP server can change ${that}; this tool cannot run until they do.`,
  });
}

export interface ToolRestrictions {
  report: () => RestrictionsReport;
  /** Writes the unknown deny-list names to stderr, once; call after every tool has registered. */
  warnUnknown: (write?: (message: string) => void) => void;
}

/**
 * Wraps `server.registerTool` so each restricted tool registers a handler that
 * refuses at once — before input reaches resolution, login or a request — and every
 * other tool registers untouched. Install it before any tool registers.
 *
 * The refused tool keeps its input schema, so it is listed unchanged, and the SDK
 * checks arguments against that schema before any handler runs: a call with
 * malformed arguments gets the usual input error, and the refusal comes once they
 * are well formed.
 */
export function restrictToolRegistrations(
  server: McpServer,
  config: Pick<FormioConfig, 'readOnly' | 'disabledTools'>
): ToolRestrictions {
  const registered: string[] = [];
  const refused: string[] = [];
  const register = server.registerTool.bind(server);

  const restricted: McpServer['registerTool'] = (name, toolConfig, callback) => {
    registered.push(name);
    const variables = restrictingVariables({ name, annotations: toolConfig.annotations, config });
    if (variables.length === 0) {
      return register(name, toolConfig, callback);
    }
    refused.push(name);
    const refusal = (async () =>
      toMcpError(toolDisabledError(name, variables))) as unknown as typeof callback;
    return register(name, toolConfig, refusal);
  };
  server.registerTool = restricted;

  const unknownTools = () =>
    (config.disabledTools ?? []).filter((name) => !registered.includes(name));

  return {
    report: () => ({
      readOnly: config.readOnly === true,
      disabledTools: [...refused].sort(),
      unknownTools: unknownTools(),
    }),
    warnUnknown: (write = (message) => process.stderr.write(`${message}\n`)) => {
      const unknown = unknownTools();
      if (unknown.length > 0) {
        write(
          `${DISABLED_TOOLS_VARIABLE} names no tool called ${unknown.join(', ')}; those names restrict nothing. Check their spelling against tools/list.`
        );
      }
    },
  };
}
