// K8 (ds-0b1): the build writes all or nothing. A write that fails after the sources compiled (--catalog names an
// existing file, so the catalog directory cannot be made) exits 1 with "write failed, previous files kept"; every
// file of the previous dist is byte for byte the same, no file is added, and no temporary file is left beside the
// targets.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { GEN, ROOT, run, buildTo, listFiles, tmp, verdict } from './lib/util.mjs';

const v = verdict('gen-atomic');
const dir = tmp('k8');
const out = join(dir, 'dist');
const good = buildTo(out);
if (v.check(good.code === 0, 'baseline build failed: ' + good.out.slice(-1500))) {
  // The previous set differs from what the next build writes, so a partial write would show.
  for (const f of listFiles(out)) writeFileSync(join(out, f), readFileSync(join(out, f), 'utf8') + '\n/* previous */\n');
  const before = new Map(listFiles(out).map((f) => [f, readFileSync(join(out, f))]));
  const blocker = join(dir, 'catalog-is-a-file');
  writeFileSync(blocker, 'x');
  const r = run(process.execPath, [GEN, '--out', out, '--catalog', blocker], { cwd: ROOT });
  v.check(r.code === 1, `exit ${r.code}, expected 1: ${r.out.trim().slice(0, 300)}`);
  v.check(/write failed, previous files kept/.test(r.out), `message: ${r.out.trim().slice(0, 300)}`);
  const after = listFiles(out);
  v.check(JSON.stringify(after) === JSON.stringify([...before.keys()]), `dist files changed: ${after.join(',')}`);
  for (const [f, buf] of before) {
    let same = false;
    try { same = readFileSync(join(out, f)).equals(buf); } catch {}
    v.check(same, `dist/${f} changed`);
  }
  const left = readdirSync(dir).concat(readdirSync(out)).filter((n) => /\.tmp$/.test(n));
  v.check(left.length === 0, `temporary files left: ${left.join(', ')}`);
  v.check(readFileSync(blocker, 'utf8') === 'x', 'the blocking file changed');
  v.info(`exit ${r.code}: ${r.out.trim().split('\n')[0].slice(0, 160)}`);
}
v.finish();
