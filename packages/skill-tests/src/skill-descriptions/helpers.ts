// Shared helpers for the skill-description and conformance suites.
//
// The library has more than one skills root: the core library at plugins/formio-ai/skills/
// and one per extension at plugins/formio-ai-<name>/skills/. skillRoots() lists them,
// core first.
//
// Enumeration scopes, deliberately distinct:
//   - topLevelSkills() — the core routing surface. Trigger wording, collision
//     guards and the combined listing budget only make sense between the skills
//     a core install lists.
//   - extensionSkills() / extensionTopLevelSkills() — what extensions add.
//   - allSkills() / allSkillDocuments() — every SKILL.md and every markdown file
//     under every root, found by recursive scan. Every library-wide rule reaches
//     extensions through these. The scan is recursive on purpose: a SKILL.md
//     below a top-level skill directory is a defect (`skill-branch-documents`
//     spec) — Codex registers it as a skill of its own and other clients ignore
//     it — so nestedSkillPaths() reports any it finds.

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SkillUnderTest } from './conformance.js';

export const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
export const CORE_SKILLS_ROOT = 'plugins/formio-ai/skills';
const skillsRoot = join(repoRoot, CORE_SKILLS_ROOT);
export const pluginsRoot = join(repoRoot, 'plugins');
// The core plugin is plugins/formio-ai/; every extension is plugins/formio-ai-<name>/.
export const EXTENSION_DIRECTORY_PREFIX = 'formio-ai-';

export const DESCRIPTION_BUDGET = 1024;

// Skills that call no tool and do no build-time work of their own: they only route
// a request to another skill, which carries its own preflight and guardrails.
export const ROUTING_ONLY_SKILLS: readonly string[] = ['formio-extensions'];

// Skills that hold no preflight gate: formio-mcp-setup, the remedy, which runs
// precisely when no tools exist, and the routing-only skills.
export const UNGATED_SKILLS: readonly string[] = ['formio-mcp-setup', ...ROUTING_ONLY_SKILLS];

export function isUngated(skillMdPath: string): boolean {
  return UNGATED_SKILLS.some((skill) => skillMdPath.split(/[/\\]/).includes(skill));
}

function directoriesIn(dir: string): string[] {
  if (!existsSync(dir)) {
    return [];
  }
  return readdirSync(dir).filter((entry) => statSync(join(dir, entry)).isDirectory());
}

/** Every extension's directory name under plugins/ (`formio-ai-uag`), sorted. */
export function extensionDirectories(): string[] {
  return directoriesIn(pluginsRoot)
    .filter((dir) => dir.startsWith(EXTENSION_DIRECTORY_PREFIX))
    .sort();
}

// Repository-relative, POSIX-separated: core first, then each extension's.
export function skillRoots(): string[] {
  const extensionRoots = extensionDirectories()
    .map((dir) => `plugins/${dir}/skills`)
    .filter((root) => existsSync(join(repoRoot, root)));
  return [CORE_SKILLS_ROOT, ...extensionRoots];
}

export function topLevelSkills(): string[] {
  return directoriesIn(skillsRoot);
}

export interface ExtensionSkill {
  name: string;
  root: string;
}

export function extensionTopLevelSkills(): ExtensionSkill[] {
  return skillRoots()
    .slice(1)
    .flatMap((root) => directoriesIn(join(repoRoot, root)).map((name) => ({ name, root })));
}

// The directory of a top-level skill, core or extension, by its name.
export function skillDirectoryOf(skill: string): string {
  const root = skillRoots().find((candidate) =>
    existsSync(join(repoRoot, candidate, skill, 'SKILL.md'))
  );
  if (!root) {
    throw new Error(`no skill named ${skill} under ${skillRoots().join(', ')}`);
  }
  return join(repoRoot, root, skill);
}

function skillMdPathsUnder(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      return skillMdPathsUnder(full);
    }
    return entry.isFile() && entry.name === 'SKILL.md' ? [full] : [];
  });
}

/**
 * Repository-relative paths of every SKILL.md below a top-level skill directory
 * (`<root>/<name>/<more>/SKILL.md`). The library ships none: a skill's branches
 * are documents its SKILL.md loads by path.
 */
export function nestedSkillPaths(
  paths: readonly string[] = allSkills().map((skill) => skill.path),
  roots: readonly string[] = skillRoots()
): string[] {
  return paths.filter((path) => {
    const root = roots.find((candidate) => path.startsWith(`${candidate}/`));
    if (!root) return false;
    return path.slice(root.length + 1).split('/').length > 2;
  });
}

/**
 * Absolute paths of every branch document: `<root>/<skill>/<branch>/<BRANCH>.md`,
 * a document a skill's SKILL.md loads by path (`skill-branch-documents` spec).
 * It carries the parent's shared preflight prose — a caller may load it without
 * its parent — so the suites that keep shared prose identical read it too.
 */
export function branchDocuments(): string[] {
  return skillRoots().flatMap((root) =>
    directoriesIn(join(repoRoot, root)).flatMap((skill) =>
      directoriesIn(join(repoRoot, root, skill))
        .map((branch) => join(repoRoot, root, skill, branch, `${branch.toUpperCase()}.md`))
        .filter((file) => existsSync(file))
    )
  );
}

/**
 * Every document an agent can be sent to directly, repository-relative and
 * POSIX-separated: each SKILL.md, then each branch document a caller loads by
 * path. Every one of them carries the shared preflight, so the suites that
 * enforce the preflight read all of them.
 */
export function entryDocuments(): string[] {
  return [
    ...allSkills().map((skill) => skill.path),
    ...branchDocuments().map((file) => toPosixPath(relative(repoRoot, file))),
  ];
}

/** True when a repository-relative path lies inside one of the named skills. */
export function isInSkill(path: string, skills: readonly string[]): boolean {
  const segments = path.split(/[/\\]/);
  return skills.some((skill) => segments.includes(skill));
}

// Both separators, not the platform's: the enumerated paths come from path.join,
// so on Windows they are backslash-separated and a POSIX-only split would return
// the whole path as the directory name — failing name/directory agreement for
// every skill in the library. path.dirname is no help either; on POSIX it reads a
// backslash as an ordinary character.
export function directoryNameOf(skillMdPath: string): string {
  const segments = skillMdPath.split(/[/\\]/).filter(Boolean);
  return segments[segments.length - 2] ?? '';
}

// Every path this module reports is POSIX-separated, whatever the platform.
// They are compared against literals written POSIX-style — the exemption list
// below, and `startsWith('plugins/formio-ai/skills/...')` filters in the suites — and
// path.relative returns the platform's separator, so on Windows those
// comparisons silently stopped matching and the rules ran over documents they
// were meant to exempt.
export function toPosixPath(filePath: string): string {
  return filePath.split(/[/\\]/).join('/');
}

function frontmatterBlock(markdown: string, label: string): string {
  const match = markdown.match(/^---\n([\s\S]*?)\n---/);
  if (!match) {
    throw new Error(`${label} has no YAML frontmatter block`);
  }
  return match[1];
}

// Frontmatter here is flat: top-level keys, values either inline or a folded
// block (`key: >-`). Nested mappings (metadata) are captured as their raw text,
// which is enough for key-level and length-level assertions.
function parseFrontmatter(block: string): Record<string, string> {
  const entries: Record<string, string> = {};
  let currentKey: string | undefined;
  for (const line of block.split('\n')) {
    const keyMatch = line.match(/^([A-Za-z][\w-]*):\s?(.*)$/);
    if (keyMatch) {
      currentKey = keyMatch[1];
      entries[currentKey] = keyMatch[2].trim();
      continue;
    }
    if (currentKey && line.trim()) {
      entries[currentKey] = `${entries[currentKey]} ${line.trim()}`.trim();
    }
  }
  return entries;
}

function normalize(text: string): string {
  return text.split(/\s+/).filter(Boolean).join(' ');
}

function descriptionFrom(block: string, label: string): string {
  const folded = block.match(/^description: >-\n([\s\S]*?)(?=^\S|\s*$(?![\s\S]))/m);
  if (folded) {
    return normalize(folded[1]);
  }
  const inline = block.match(/^description:[ \t]+(.+)$/m);
  if (inline) {
    return normalize(inline[1]);
  }
  throw new Error(`${label} frontmatter has no description`);
}

function skillsUnder(root: string): SkillUnderTest[] {
  return skillMdPathsUnder(join(repoRoot, root)).map((skillMdPath) => {
    const relativePath = toPosixPath(relative(repoRoot, skillMdPath));
    const markdown = readFileSync(skillMdPath, 'utf8');
    const block = frontmatterBlock(markdown, relativePath);
    return {
      path: relativePath,
      directoryName: directoryNameOf(skillMdPath),
      frontmatter: parseFrontmatter(block),
      description: descriptionFrom(block, relativePath),
    };
  });
}

export function allSkills(): SkillUnderTest[] {
  return skillRoots().flatMap(skillsUnder);
}

export function extensionSkills(): SkillUnderTest[] {
  return skillRoots().slice(1).flatMap(skillsUnder);
}

// Live instructions are not confined to SKILL.md — most of the orchestration
// prose lives in sibling reference documents, so portability rules have to be
// enforced over every markdown file in the library.
export interface SkillDocument {
  path: string;
  body: string;
}

// Exempt by explicit path, never by heuristic: formio-mcp-setup owns the
// per-client configuration table and reload list, so client-specific paths are
// its subject rather than a leak.
//
// Eval runbooks used to need an exemption too. They no longer live under
// plugins/formio-ai/ — see packages/skill-tests/evals/<skill>/ and the shipped-surface boundary suite — so the
// exemption was removed rather than kept as dead code.
export const CLIENT_SPECIFIC_DOC_EXEMPTIONS = [
  'plugins/formio-ai/skills/formio-mcp-setup/SKILL.md',
] as const;

function markdownPathsUnder(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      return markdownPathsUnder(full);
    }
    return entry.isFile() && entry.name.endsWith('.md') ? [full] : [];
  });
}

export function allSkillDocuments(): SkillDocument[] {
  return skillRoots()
    .flatMap((root) => markdownPathsUnder(join(repoRoot, root)))
    .map((docPath) => ({
      path: toPosixPath(relative(repoRoot, docPath)),
      body: readFileSync(docPath, 'utf8'),
    }));
}

export function liveSkillDocuments(): SkillDocument[] {
  const exempt = new Set<string>(CLIENT_SPECIFIC_DOC_EXEMPTIONS);
  return allSkillDocuments().filter((doc) => !exempt.has(doc.path));
}

export function skillDocument(path: string): SkillDocument {
  return { path, body: readFileSync(join(repoRoot, path), 'utf8') };
}

export function skillDocumentExists(path: string): boolean {
  return existsSync(join(repoRoot, path));
}

export function descriptionOf(skill: string): string {
  const label = `${skill}/SKILL.md`;
  const markdown = readFileSync(join(skillDirectoryOf(skill), 'SKILL.md'), 'utf8');
  return descriptionFrom(frontmatterBlock(markdown, label), label);
}
