// Files a public push or publish would carry: the git tree of the worktree (tracked, plus untracked files that
// are not ignored — what the next commit could add) and the files of the npm archive.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, listFiles, pack, run, tmp } from './util.mjs';

export function treeFiles() {
  const r = run('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: ROOT });
  if (r.code !== 0) throw new Error('git ls-files failed: ' + r.out);
  return [...new Set(r.stdout.split('\0').filter(Boolean))].sort().map((f) => ({ name: f, path: join(ROOT, f) }));
}

export function archiveFiles() {
  const p = pack(tmp('arch'));
  const x = tmp('archx');
  const t = run('tar', ['-xzf', p.file, '-C', x]);
  if (t.code !== 0) throw new Error('tar failed: ' + t.out);
  return listFiles(join(x, 'package')).map((f) => ({ name: 'archive:' + f, path: join(x, 'package', f) }));
}

export const readText = (f) => { try { return readFileSync(f.path, 'utf8'); } catch { return null; } };
