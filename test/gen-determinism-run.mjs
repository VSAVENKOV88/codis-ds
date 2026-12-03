// G2, K3: the generator's output (dist and catalog/index.html) is a function of the sources only: three builds, one
// of them from another cwd with TZ=Pacific/Kiritimati and LANG/LC_ALL=tr_TR.UTF-8, give the same files byte for byte.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildPackage, listFiles, tmp, verdict } from './lib/util.mjs';

const v = verdict('gen-determinism');
const a = tmp('g2a'), b = tmp('g2b'), c = tmp('g2c');
const ra = buildPackage(a);
const rb = buildPackage(b, { cwd: c, env: { ...process.env, TZ: 'Pacific/Kiritimati', LANG: 'tr_TR.UTF-8', LC_ALL: 'tr_TR.UTF-8' } });
const rc = buildPackage(c);
for (const [n, r] of [['a', ra], ['b', rb], ['c', rc]]) v.check(r.code === 0, `build ${n} failed: ${r.out.slice(-1000)}`);
const fa = listFiles(a), fb = listFiles(b), fc = listFiles(c);
const want = ['catalog/index.html', ...['base.css', 'components.css', 'tokens.css', 'tokens.d.mts', 'tokens.json', 'tokens.mjs'].map((f) => 'dist/' + f)];
v.check(JSON.stringify(fa) === JSON.stringify(want), `files ${fa.join(',')}, expected ${want.join(',')}`);
for (const [n, f, d] of [['b', fb, b], ['c', fc, c]]) {
  v.check(JSON.stringify(f) === JSON.stringify(fa), `build ${n} files differ: ${f.join(',')}`);
  for (const x of fa) {
    let same = false;
    try { same = readFileSync(join(a, x)).equals(readFileSync(join(d, x))); } catch {}
    v.check(same, `${x}: build ${n} differs from build a`);
  }
}
v.finish();
