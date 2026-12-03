// P2: every key of package.json "exports" resolves to an existing file in an installed copy of the packed
// archive (npm install <tgz> --ignore-scripts), through require.resolve and import.meta.resolve; ./package.json
// is exported. Every key has a `default` condition (./tokens.mjs also `types`).
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, pack, run, tmp, verdict } from './lib/util.mjs';

const KEYS = ['./tokens.css', './tokens.mjs', './tokens.json', './components.css', './base.css', './package.json'];
const v = verdict('exports-resolve');
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
const ex = pkg.exports || {};
v.check(JSON.stringify(Object.keys(ex).sort()) === JSON.stringify([...KEYS].sort()), `exports keys ${Object.keys(ex)}, expected ${KEYS}`);
for (const k of Object.keys(ex)) {
  const t = ex[k];
  v.check(t && typeof t === 'object' && typeof t.default === 'string', `exports["${k}"] has no default condition`);
}
v.check(ex['./tokens.mjs'] && ex['./tokens.mjs'].types === './dist/tokens.d.mts', 'exports["./tokens.mjs"].types must be ./dist/tokens.d.mts');
let p = null;
try { p = pack(tmp('p2')); } catch (e) { v.fail(e.message); }
if (p) {
  const app = tmp('p2app');
  writeFileSync(join(app, 'package.json'), '{"name":"consumer","version":"1.0.0","private":true}');
  const i = run('npm', ['install', p.file, '--ignore-scripts', '--no-audit', '--no-fund', '--offline'], { cwd: app });
  if (v.check(i.code === 0, 'npm install failed: ' + i.out.slice(-1500))) {
    const probe = `import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(${JSON.stringify(join(app, 'index.js'))});
const res = {};
for (const k of ${JSON.stringify(KEYS)}) {
  const spec = '@codis-ds/core' + k.slice(1);
  let r = null, m = null;
  try { r = require.resolve(spec); } catch (e) { r = 'ERR ' + e.code; }
  try { m = fileURLToPath(import.meta.resolve(spec)); } catch (e) { m = 'ERR ' + e.code; }
  res[k] = [r, m];
}
console.log(JSON.stringify(res));`;
    writeFileSync(join(app, 'probe.mjs'), probe);
    const r = run(process.execPath, [join(app, 'probe.mjs')], { cwd: app });
    let res = {};
    try { res = JSON.parse(r.stdout); } catch { v.fail('probe failed: ' + r.out.slice(0, 1500)); }
    for (const k of KEYS) {
      const [req, imp] = res[k] || [];
      for (const [how, path] of [['require.resolve', req], ['import.meta.resolve', imp]]) {
        v.check(path && !path.startsWith('ERR') && existsSync(path), `${k}: ${how} -> ${path}`);
      }
      v.info(`${k} -> ${String(imp).split('/node_modules/')[1]}`);
    }
  }
}
v.finish();
