// P1: `npm pack` puts exactly the published files into the archive — dist (6 generated files), the built catalog page
// catalog/index.html, LICENSE, THIRD_PARTY.md, README, CHANGELOG, package.json; no sources, tests, fixtures, catalog
// sources or sprite — and dist and the catalog in the archive equal a fresh build byte for byte (neither is committed;
// prepack builds them).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, buildPackage, listFiles, pack, run, tmp, verdict } from './lib/util.mjs';

const WANT = ['CHANGELOG.md', 'LICENSE', 'README.md', 'THIRD_PARTY.md', 'catalog/index.html', 'dist/base.css', 'dist/components.css', 'dist/tokens.css', 'dist/tokens.d.mts',
  'dist/tokens.json', 'dist/tokens.mjs', 'package.json'];
const v = verdict('pack-contents');
let p = null;
try { p = pack(tmp('p1')); } catch (e) { v.fail(e.message); }
if (p) {
  v.check(JSON.stringify(p.files) === JSON.stringify(WANT), `archive files:\n    ${p.files.join(' ')}\n  expected:\n    ${WANT.join(' ')}`);
  v.check(p.file.endsWith(`codis-ds-core-${JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version}.tgz`), 'archive name ' + p.file);
  const x = tmp('p1x');
  const t = run('tar', ['-xzf', p.file, '-C', x]);
  v.check(t.code === 0, 'tar failed: ' + t.out);
  const fresh = tmp('p1b');
  const b = buildPackage(fresh);
  v.check(b.code === 0, 'build failed: ' + b.out.slice(-1000));
  const inPack = p.files.filter((f) => /^(dist|catalog)\//.test(f));
  v.check(JSON.stringify(inPack) === JSON.stringify(listFiles(fresh)), `generated files in archive ${inPack.join(',')} differ from a fresh build ${listFiles(fresh).join(',')}`);
  for (const f of inPack) {
    let same = false;
    try { same = readFileSync(join(x, 'package', f)).equals(readFileSync(join(fresh, f))); } catch {}
    v.check(same, `${f} in the archive differs from a fresh build`);
  }
  v.info(`${p.files.length} files in ${p.file.split('/').pop()}`);
}
v.finish();
