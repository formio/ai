import { readFile } from 'node:fs/promises';
import { isAbsolute } from 'node:path';
import { isRecord, ToolError } from './tool-errors.js';

function refuse(message: string, cause?: unknown): ToolError {
  return new ToolError({
    code: 'INVALID_ARGUMENT',
    message: `${message} Nothing was imported.`,
    cause,
  });
}

async function readTemplateText(path: string): Promise<string> {
  try {
    return await readFile(path, 'utf8');
  } catch (cause) {
    const reason = cause instanceof Error ? cause.message : String(cause);
    throw refuse(
      `Could not read the template at ${path} (${reason}). The path is read by the machine this server runs on; when the file is not there, such as with a server in a container, pass its contents as \`template\` instead.`,
      cause
    );
  }
}

// The parser's own error quotes the text it stopped at, and the path may name a file
// that is not a template at all, so neither it nor any of the contents is repeated.
function parseTemplate(text: string, path: string): Record<string, unknown> {
  const parsed = ((): unknown => {
    try {
      return JSON.parse(text.replace(/^\uFEFF/, ''));
    } catch {
      return undefined;
    }
  })();
  if (!isRecord(parsed)) {
    throw refuse(`The file at ${path} does not hold a JSON object, so it is not a template.`);
  }
  return parsed;
}

export interface TemplateSource {
  template?: Record<string, unknown>;
  /** An absolute path to a template file on the machine the server runs on. */
  templatePath?: string;
}

/** The template a caller supplied, inline or as a file; exactly one of the two. */
export async function loadTemplate({
  template,
  templatePath,
}: TemplateSource): Promise<Record<string, unknown>> {
  if (template !== undefined && templatePath === undefined) {
    return template;
  }
  if (templatePath === undefined || template !== undefined) {
    throw refuse(
      `Pass exactly one of \`templatePath\` and \`template\`; ${template === undefined ? 'neither' : 'both'} came.`
    );
  }
  if (!isAbsolute(templatePath)) {
    throw refuse(`\`templatePath\` must be an absolute path, not ${JSON.stringify(templatePath)}.`);
  }
  return parseTemplate(await readTemplateText(templatePath), templatePath);
}
