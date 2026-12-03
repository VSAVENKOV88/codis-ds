// K1 (ds-0b1): the spark icon of the catalog is the filled four-pointed star of the mock (owner 2026-12-03, «Ок, по
// рекомендации»): symbol i-spark of catalog-src/sprite.svg equals mock-v2/src/sprite.part line 22 — viewBox 0 0 10 10,
// the same path, fill="currentColor" stroke="none" — and is marked data-src="own". The icons note of the built
// catalog names every icon that is not from Lucide, by its source (own and the CoDis mark).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, buildPackage, tmp, verdict } from './lib/util.mjs';

const v = verdict('icons-own');
// mock-v2/src/sprite.part:22 (the mock sprite is not a fixture: G7, owner's variant A); copied verbatim.
const MOCK = { viewBox: '0 0 10 10', d: 'M5 0l1.4 3.6L10 5 6.4 6.4 5 10 3.6 6.4 0 5l3.6-1.4z', fill: 'currentColor', stroke: 'none' };
const sprite = readFileSync(join(ROOT, 'catalog-src', 'sprite.svg'), 'utf8');
const sym = /<symbol\b[^>]*\bid="i-spark"[^>]*>([\s\S]*?)<\/symbol>/.exec(sprite);
if (v.check(sym, 'sprite has no symbol i-spark')) {
  const open = /<symbol\b[^>]*>/.exec(sym[0])[0];
  const attr = (s, n) => new RegExp('\\s' + n + '="([^"]*)"').exec(s)?.[1];
  v.check(attr(open, 'viewBox') === MOCK.viewBox, `i-spark viewBox ${attr(open, 'viewBox')}, expected ${MOCK.viewBox}`);
  v.check(attr(open, 'data-src') === 'own', `i-spark data-src ${attr(open, 'data-src')}, expected own`);
  const paths = [...sym[1].matchAll(/<(\w+)\b[^>]*>/g)].map((m) => m[0]);
  v.check(paths.length === 1 && /^<path\b/.test(paths[0]), `i-spark children ${paths.join(' ')}, expected one path`);
  if (paths[0]) for (const k of ['d', 'fill', 'stroke']) v.check(attr(paths[0], k) === MOCK[k], `i-spark path ${k}="${attr(paths[0], k)}", expected "${MOCK[k]}"`);
}
const src = [...sprite.matchAll(/<symbol\b[^>]*\bid="i-([\w-]+)"[^>]*\bdata-src="([^"]+)"/g)].map(([, id, s]) => ({ id, s }));
const dir = tmp('k1own');
const b = buildPackage(dir);
if (v.check(b.code === 0, 'build failed: ' + b.out.slice(-1500))) {
  const html = readFileSync(join(dir, 'catalog', 'index.html'), 'utf8');
  const note = (/<[^>]*\bid="icons-note"[^>]*>([^<]*)</.exec(html) || [])[1] || '';
  for (const { id, s } of src.filter((x) => !x.s.startsWith('lucide:'))) {
    v.check(new RegExp((s === 'own' ? 'свои' : 'знак CoDis') + '[^;.]*\\b' + id + '\\b').test(note), `icons note does not name ${id} (${s}): ${JSON.stringify(note)}`);
  }
  v.check(note.includes('Lucide') && note.includes(String(src.filter((x) => x.s.startsWith('lucide:')).length)), `icons note: ${JSON.stringify(note)}`);
  v.info(`note: ${note}`);
}
v.finish();
