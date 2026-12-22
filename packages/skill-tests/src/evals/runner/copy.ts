/**
 * Copies a tree with every symbolic link below it replaced by a copy of its target.
 * Node's cpSync dereferences only the path it is given, so a fixture whose
 * entries link into another harness's seed would reach the session as links back
 * into the repository, and an edit to the workspace would edit the seed.
 */
import { copyFileSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

export interface CopyResolvedOptions {
  source: string;
  target: string;
  /** Returns true for a source path to leave out, along with everything below it. */
  skip?: (path: string) => boolean;
}

export function copyResolved({ source, target, skip = () => false }: CopyResolvedOptions): void {
  if (skip(source)) {
    return;
  }
  if (!statSync(source).isDirectory()) {
    mkdirSync(join(target, '..'), { recursive: true });
    copyFileSync(source, target);
    return;
  }
  mkdirSync(target, { recursive: true });
  readdirSync(source).forEach((name) =>
    copyResolved({ source: join(source, name), target: join(target, name), skip })
  );
}
