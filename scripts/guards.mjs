#!/usr/bin/env node
// Guard runner (npm test). A guard is any *-run.mjs under test/ (directories named fixtures or node_modules are
// skipped: they hold inputs of guards, not guards) and is judged by its exit code alone.
// Output contract read by the agents' chain (guardRerun in its config):
//   "FAIL <name> (…)" for every red guard, followed by the tail of its output;
//   last line "TOTAL: G green · R red · N total"; exit code 1 when anything is red.
// Options: --only <name>[,<name>…] (name = file name without .mjs; an unknown name counts as red),
//          --concurrency <n> (default 4), --timeout <seconds> per guard (default 600), --list, --root <dir>.
import { readdirSync, statSync } from 'node:fs';
import { join, resolve, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const root = resolve(opt('--root') || join(ROOT, 'test'));
const concurrency = Math.max(1, Number(opt('--concurrency')) || 4);
const timeoutMs = Math.max(1, Number(opt('--timeout')) || 600) * 1000;

function find(dir) {
  const out = [];
  for (const n of readdirSync(dir).sort()) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) { if (n !== 'fixtures' && n !== 'node_modules') out.push(...find(p)); }
    else if (n.endsWith('-run.mjs')) out.push(p);
  }
  return out;
}

const all = find(root).map((p) => ({ name: basename(p, '.mjs'), path: p }));
if (args.includes('--list')) {
  for (const g of all) console.log(g.name);
  process.exit(0);
}
const only = opt('--only');
let jobs = all, unknown = [];
if (only) {
  const want = only.split(',').map((s) => s.trim().replace(/\.mjs$/, '')).filter(Boolean);
  jobs = all.filter((g) => want.includes(g.name));
  unknown = want.filter((w) => !all.some((g) => g.name === w));
}

function runOne(g) {
  return new Promise((done) => {
    const t0 = Date.now();
    const child = spawn(process.execPath, [g.path], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    child.stdout.on('data', (b) => { out += b; });
    child.stderr.on('data', (b) => { out += b; });
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; child.kill('SIGKILL'); }, timeoutMs);
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      done({ g, code, signal, timedOut, out, secs: ((Date.now() - t0) / 1000).toFixed(1) });
    });
  });
}

let green = 0, red = 0;
for (const name of unknown) { red++; console.log(`FAIL ${name} (not found)`); }
const queue = jobs.slice();
async function worker() {
  for (let g = queue.shift(); g; g = queue.shift()) {
    const r = await runOne(g);
    if (r.code === 0 && !r.timedOut) { green++; console.log(`ok   ${g.name} (${r.secs}s)`); continue; }
    red++;
    const why = r.timedOut ? `timeout ${timeoutMs / 1000}s` : r.signal ? `signal ${r.signal}` : `exit ${r.code}`;
    const tail = r.out.trimEnd().split('\n').slice(-40).map((l) => '    ' + l).join('\n');
    console.log(`FAIL ${g.name} (${why}, ${r.secs}s)\n${tail}`);
  }
}
await Promise.all(Array.from({ length: Math.min(concurrency, jobs.length || 1) }, worker));
console.log(`TOTAL: ${green} green · ${red} red · ${green + red} total`);
process.exitCode = red ? 1 : 0;
