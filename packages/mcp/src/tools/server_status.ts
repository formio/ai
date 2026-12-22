import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { SERVER_NAME, SERVER_VERSION } from '../cli-launch.js';
import { FormioConfig } from '../config.js';
import { toMcpError, toMcpStructuredResult } from '../mcp-responses.js';
import { serverStatusOutput } from '../output-schemas.js';
import { cwdSchema } from '../project-resolver.js';
import { local } from '../tool-annotations.js';
import {
  DISABLED_TOOLS_VARIABLE,
  READ_ONLY_VARIABLE,
  type RestrictionsReport,
} from '../tool-restrictions.js';
import {
  projectReportPayload,
  projectReportText,
  reportProjectForTool,
  toolDirectory,
} from './project-resolution.js';

export interface ServerStatusOptions {
  cwd?: () => string;
  /** The active tool restrictions; none when absent. */
  restrictions?: () => RestrictionsReport;
}

const UNRESTRICTED: RestrictionsReport = { readOnly: false, disabledTools: [], unknownTools: [] };

export function registerServerStatusTool(
  server: McpServer,
  config: FormioConfig,
  options: ServerStatusOptions = {}
) {
  const getServerCwd = options.cwd ?? (() => process.cwd());
  const getRestrictions = options.restrictions ?? (() => UNRESTRICTED);
  server.registerTool(
    'server_status',
    {
      description:
        "Report this server's name and version and how `cwd` resolves to a project, as project_get does. It makes no Form.io request and needs no credentials: call it first when other tools fail.",
      inputSchema: z.strictObject({ cwd: cwdSchema }),
      outputSchema: serverStatusOutput,
      annotations: local('Report server status', true),
    },
    async ({ cwd }) => {
      const notes: string[] = [];
      const heading = `${SERVER_NAME} ${SERVER_VERSION}`;
      try {
        const directory = await toolDirectory({ server, cwd, serverCwd: getServerCwd });
        const report = reportProjectForTool({ directory, config, notes });
        const restrictions = getRestrictions();
        return toMcpStructuredResult(
          {
            name: SERVER_NAME,
            version: SERVER_VERSION,
            ...projectReportPayload(report, directory),
            restrictions,
          },
          [heading, projectReportText(report), ...restrictionsText(restrictions)].join('\n')
        );
      } catch (error) {
        // A record that cannot be read is not "nothing configured"; it fails as
        // project_get does, naming the server that answered.
        return toMcpError(error, [heading, ...notes]);
      }
    }
  );
}

/** The restrictions in prose, for a client that shows only text; nothing when there are none. */
function restrictionsText({ readOnly, disabledTools, unknownTools }: RestrictionsReport): string[] {
  return [
    ...(readOnly
      ? [`${READ_ONLY_VARIABLE} is on: every tool that writes to a deployment is refused.`]
      : []),
    ...(disabledTools.length > 0 ? [`Refused tools: ${disabledTools.join(', ')}.`] : []),
    ...(unknownTools.length > 0
      ? [`${DISABLED_TOOLS_VARIABLE} names no tool called ${unknownTools.join(', ')}.`]
      : []),
  ];
}
