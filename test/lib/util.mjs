// Shared helpers of the guards: repository paths, a temporary directory, child processes, verdict.
import { mkdtempSync, rmSync, readdirSync, statSync, mkdirSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url)).replace(/\/$/, '');
export const GEN = join(ROOT, 'build', 'gen.mjs');

export function tmp(prefix) {
  const d = mkdtempSync(join(tmpdir(), 'codis-ds-' + prefix + '-'));
  process.on('exit', () => { try { rmSync(d, { recursive: true, force: true }); } catch {} });
  return d;
}

export function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 64 << 20, ...opts });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || ''), stdout: r.stdout || '', error: r.error };
}

// Builds the package's generated files into `out` (the generator's --out) and returns the run.
export function buildTo(out, opts = {}) {
  return run(process.execPath, [GEN, '--out', out], { cwd: ROOT, ...opts });
}

// Builds dist and the catalog into `dir` (dir/dist, dir/catalog/index.html), the layout of the installed package.
export function buildPackage(dir, opts = {}) {
  return run(process.execPath, [GEN, '--out', join(dir, 'dist'), '--catalog', join(dir, 'catalog')], { cwd: ROOT, ...opts });
}

export function listFiles(dir, base = dir) {
  const out = [];
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) out.push(...listFiles(p, base));
    else out.push(p.slice(base.length + 1));
  }
  return out.sort();
}

// Collects failures; finish() prints them and sets the exit code (a guard is judged by its exit code).
export function verdict(name) {
  const fails = [];
  return {
    check(cond, msg) { if (!cond) fails.push(msg); return !!cond; },
    fail(msg) { fails.push(msg); },
    info(msg) { console.log('  ' + msg); },
    finish() {
      if (fails.length) {
        for (const f of fails.slice(0, 60)) console.log('✗ ' + f);
        if (fails.length > 60) console.log(`… ${fails.length - 60} more`);
        console.log(`${name}: RED (${fails.length})`);
        process.exitCode = 1;
      } else console.log(`${name}: green`);
    },
  };
}

// npm pack of a copy of the working tree (the files git would carry: tracked and not ignored) into `dest`; prepack
// builds dist and the catalog inside the copy, so guards that pack in parallel never write the worktree's dist.
// Returns the absolute path of the archive and its file list.
export function pack(dest) {
  const ls = run('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: ROOT });
  if (ls.code !== 0) throw new Error('git ls-files failed: ' + ls.out);
  const copy = tmp('packsrc');
  for (const f of new Set(ls.stdout.split('\0').filter(Boolean))) {
    try { statSync(join(ROOT, f)); } catch { continue; } // deleted but still in the index
    mkdirSync(dirname(join(copy, f)), { recursive: true });
    copyFileSync(join(ROOT, f), join(copy, f));
  }
  const r = run('npm', ['pack', '--json', '--pack-destination', dest], { cwd: copy });
  if (r.code !== 0) throw new Error('npm pack failed: ' + r.out.slice(-2000));
  const j = JSON.parse(r.stdout.slice(r.stdout.indexOf('[')));
  return { file: join(dest, j[0].filename), files: j[0].files.map((f) => f.path).sort(), name: j[0].name, version: j[0].version };
}
