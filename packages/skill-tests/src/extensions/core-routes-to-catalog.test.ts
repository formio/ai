// Core skills that a request for an extension's subject can reach first send that
// part to the catalog (`skill-extensions` spec, "Core orchestrators send an
// extension's part of a request to the catalog").
//
// The catalog is invoked least by design, so over Claude Code's listing budget its
// description is the first one dropped. A request that mixes core work with an
// extension's subject — "a help desk where an agent triages every ticket" — then
// lands in the core skill that owns the rest of it, and that skill has to know the
// part it does not own goes to `formio-extensions`.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { descriptionOf, repoRoot } from '../skill-descriptions/helpers.js';

const read = (path: string): string =>
  readFileSync(join(repoRoot, 'plugins/formio-ai/skills', path), 'utf8');

describe('core skills route an extension’s part of a request to the catalog', () => {
  it.each(['formio-application', 'formio-form-builder'])(
    '%s names formio-extensions in its description',
    (skill) => {
      expect(descriptionOf(skill)).toContain('`formio-extensions`');
    }
  );

  it("formio-application's intent step sends a part no core skill owns to the catalog", () => {
    const intent = read('formio-application/INTENT.md');
    expect(intent).toMatch(/no core skill owns/i);
    expect(intent).toContain('`formio-extensions`');
  });

  it("formio-form-builder's intent step sends an agent-filled form to the catalog", () => {
    const step = read('formio-form-builder/SKILL.md').match(
      /### Step 1 — INTENT\n([\s\S]*?)(?=\n### )/
    )?.[1];
    expect(step).toContain('`formio-extensions`');
  });

  it('formio-mcp-setup sends MCP clients for a form’s own users to the catalog', () => {
    const body = read('formio-mcp-setup/SKILL.md').split(/^---$/m).slice(2).join('---');
    expect(body).toContain('`formio-extensions`');
  });
});
