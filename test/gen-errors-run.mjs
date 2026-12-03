// G4: the generator refuses a broken source — unknown alias, a CSS name declared twice in one scope, theme modes
// that differ, an alias cycle, a :root group referring to a theme token — with a non-zero exit code and the token
// in the message, and leaves the previous output untouched (nothing is written before the whole source compiles).
// K6 (ds-0b1): a person colour without its badge text person-N-on refuses the build of the catalog the same way
// (the people table and the avatars need the pair); the previous dist and catalog stay byte for byte.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, GEN, run, buildTo, buildPackage, listFiles, tmp, verdict } from './lib/util.mjs';

const v = verdict('gen-errors');
const src = JSON.parse(readFileSync(join(ROOT, 'tokens', 'tokens.json'), 'utf8'));
const clone = () => JSON.parse(JSON.stringify(src));
const CASES = [
  ['unknown alias', 'theme.bg', (d) => { d.theme.bg.$value = '{pine.pine-999}'; }],
  ['duplicate name in a scope', 'white', (d) => { d.lime.white = { $value: '{pine.white}' }; }],
  ['theme modes differ', 'theme.ok', (d) => { delete d.theme.ok.$extensions['cc.codis'].modes.light; }],
  ['alias cycle', 'pine-300', (d) => { d.pine['pine-300'].$value = '{badge.badge-other}'; }],
  [':root group refers to a theme token', 'badge-other', (d) => { d.badge['badge-other'].$value = '{theme.border}'; }],
];
const out = tmp('g4');
const good = buildTo(out);
if (v.check(good.code === 0, 'baseline build failed: ' + good.out.slice(-1500))) {
  const before = new Map(listFiles(out).map((f) => [f, readFileSync(join(out, f))]));
  for (const [title, token, mutate] of CASES) {
    const d = clone();
    try { mutate(d); } catch (e) { v.fail(`${title}: cannot prepare the case (${e.message})`); continue; }
    const f = join(tmp('g4src'), 'tokens.json');
    writeFileSync(f, JSON.stringify(d, null, 2));
    const r = run(process.execPath, [GEN, '--src', f, '--out', out], { cwd: ROOT });
    v.check(r.code !== 0 && r.code !== null, `${title}: generator exit ${r.code}, expected a refusal`);
    v.check(r.out.includes(token), `${title}: message does not name ${token}: ${r.out.trim().slice(0, 300)}`);
    v.info(`${title}: exit ${r.code}: ${r.out.trim().split('\n')[0].slice(0, 160)}`);
    const after = listFiles(out);
    v.check(JSON.stringify(after) === JSON.stringify([...before.keys()]), `${title}: output files changed: ${after.join(',')}`);
    for (const [fname, buf] of before) {
      let same = false;
      try { same = readFileSync(join(out, fname)).equals(buf); } catch {}
      v.check(same, `${title}: ${fname} changed`);
    }
  }
}
const pkg = tmp('g4pkg');
const goodPkg = buildPackage(pkg);
if (v.check(goodPkg.code === 0, 'baseline package build failed: ' + goodPkg.out.slice(-1500))) {
  const before = new Map(listFiles(pkg).map((f) => [f, readFileSync(join(pkg, f))]));
  const d = clone();
  d.person['person-9'] = JSON.parse(JSON.stringify(d.person['person-1']));
  const f = join(tmp('g4src'), 'tokens.json');
  writeFileSync(f, JSON.stringify(d, null, 2));
  const r = run(process.execPath, [GEN, '--src', f, '--out', join(pkg, 'dist'), '--catalog', join(pkg, 'catalog')], { cwd: ROOT });
  v.check(r.code !== 0 && r.code !== null, `person without -on: generator exit ${r.code}, expected a refusal`);
  v.check(r.out.includes('person-9'), `person without -on: message does not name person-9: ${r.out.trim().slice(0, 300)}`);
  v.info(`person without -on: exit ${r.code}: ${r.out.trim().split('\n')[0].slice(0, 160)}`);
  const after = listFiles(pkg);
  v.check(JSON.stringify(after) === JSON.stringify([...before.keys()]), `person without -on: output files changed: ${after.join(',')}`);
  for (const [fname, buf] of before) {
    let same = false;
    try { same = readFileSync(join(pkg, fname)).equals(buf); } catch {}
    v.check(same, `person without -on: ${fname} changed`);
  }
}
v.finish();
