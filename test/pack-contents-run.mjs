// P1: `npm pack` puts exactly the published files into the archive — dist (6 generated files), LICENSE, README,
// CHANGELOG, package.json; no sources, tests, fixtures or catalog sources — and dist in the archive equals a fresh
// build byte for byte (dist is not committed; prepack builds it).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildTo, listFiles, pack, run, tmp, verdict } from './lib/util.mjs';

const WANT = ['CHANGELOG.md', 'LICENSE', 'README.md', 'dist/base.css', 'dist/components.css', 'dist/tokens.css', 'dist/tokens.d.mts',
  'dist/tokens.json', 'dist/tokens.mjs', 'package.json'];
const v = verdict('pack-contents');
let p = null;
try { p = pack(tmp('p1')); } catch (e) { v.fail(e.message); }
if (p) {
  v.check(JSON.stringify(p.files) === JSON.stringify(WANT), `archive files:\n    ${p.files.join(' ')}\n  expected:\n    ${WANT.join(' ')}`);
  v.check(p.file.endsWith('codis-ds-0.1.0.tgz'), 'archive name ' + p.file);
  const x = tmp('p1x');
  const t = run('tar', ['-xzf', p.file, '-C', x]);
  v.check(t.code === 0, 'tar failed: ' + t.out);
  const fresh = tmp('p1b');
  const b = buildTo(fresh);
  v.check(b.code === 0, 'build failed: ' + b.out.slice(-1000));
  const inPack = listFiles(join(x, 'package', 'dist'));
  v.check(JSON.stringify(inPack) === JSON.stringify(listFiles(fresh)), `dist in archive ${inPack.join(',')} differs from a fresh build`);
  for (const f of inPack) {
    let same = false;
    try { same = readFileSync(join(x, 'package', 'dist', f)).equals(readFileSync(join(fresh, f))); } catch {}
    v.check(same, `dist/${f} in the archive differs from a fresh build`);
  }
  v.info(`${p.files.length} files in ${p.file.split('/').pop()}`);
}
v.finish();
