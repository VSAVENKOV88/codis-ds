// ds-0c (owner 2026-12-03, question 7 «по рекомендации»): the catalog sprite carries i-eye, the Lucide icon eye of
// lucide-react 0.468.0 (the version THIRD_PARTY.md names), marked data-src="lucide:eye"; THIRD_PARTY.md lists `eye`
// among the Lucide icons used; the built catalog page holds the symbol.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, buildPackage, tmp, verdict } from './lib/util.mjs';

const v = verdict('icon-eye');
// lucide-react 0.468.0 dist/esm/icons/eye.js, the icon node copied verbatim.
const LUCIDE_EYE = [
  ['path', { d: 'M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0' }],
  ['circle', { cx: '12', cy: '12', r: '3' }],
];
const attrs = (s) => Object.fromEntries([...s.matchAll(/\s([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
const check = (text, where) => {
  const sym = /<symbol\b[^>]*\bid="i-eye"[^>]*>([\s\S]*?)<\/symbol>/.exec(text);
  if (!v.check(sym, `${where}: no symbol i-eye`)) return;
  const open = attrs(/<symbol\b[^>]*>/.exec(sym[0])[0]);
  v.check(open.viewBox === '0 0 24 24', `${where}: i-eye viewBox ${open.viewBox}, expected 0 0 24 24`);
  if (where === 'catalog-src/sprite.svg') v.check(open['data-src'] === 'lucide:eye', `${where}: i-eye data-src ${open['data-src']}, expected lucide:eye`);
  const kids = [...sym[1].matchAll(/<(\w+)\b([^>]*)\/?>/g)].map((m) => [m[1], attrs(m[2])]);
  v.check(kids.length === LUCIDE_EYE.length, `${where}: i-eye has ${kids.length} elements, expected ${LUCIDE_EYE.length}`);
  LUCIDE_EYE.forEach(([tag, a], i) => {
    const k = kids[i];
    v.check(k && k[0] === tag && Object.entries(a).every(([n, x]) => k[1][n] === x), `${where}: i-eye element ${i + 1} ${JSON.stringify(k)}, expected ${tag} ${JSON.stringify(a)}`);
  });
};
check(readFileSync(join(ROOT, 'catalog-src', 'sprite.svg'), 'utf8'), 'catalog-src/sprite.svg');
const third = readFileSync(join(ROOT, 'THIRD_PARTY.md'), 'utf8');
v.check(/Icons used:\s*[^\n]*`eye`/.test(third), 'THIRD_PARTY.md "Icons used" does not list `eye`');
const dir = tmp('eye');
const b = buildPackage(dir);
if (v.check(b.code === 0, 'build failed: ' + b.out.slice(-1500))) check(readFileSync(join(dir, 'catalog', 'index.html'), 'utf8'), 'catalog/index.html');
v.finish();
