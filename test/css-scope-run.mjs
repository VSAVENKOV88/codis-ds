// C3: every selector of css/components.css carries a cd- class or [data-cd-theme]; a state class .is-* appears
// only in or below a cd- compound (.cd-btn.is-hover, .cd-steps li.is-done); global selectors live only in css/base.css. Components CSS goes into a
// canvas frame's document (arc 6, G-11), where a global reset would restyle the user's page.
// The same reason holds for custom properties: the package names its own --cd-* only (K10 below).
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, buildPackage, tmp, verdict } from './lib/util.mjs';
import { parseRules, splitSelectors } from './lib/css.mjs';

const v = verdict('css-scope');
const compounds = (sel) => {
  const out = [];
  let cur = '', depth = 0;
  for (const c of sel) {
    if (c === '(' || c === '[') depth++;
    if (c === ')' || c === ']') depth--;
    if (depth === 0 && /[\s>+~]/.test(c)) { if (cur) out.push(cur); cur = ''; continue; }
    cur += c;
  }
  if (cur) out.push(cur);
  return out;
};
// Scoped: a cd- class, [data-cd-theme], or a class token that starts with cd- written as attributes
// ([class^="cd-"] / [class*=" cd-"]: "inside any component", the frame contract of icons, K12 ds-0b1).
const hasCd = (s) => /\.cd-[\w-]/.test(s) || /\[data-cd-theme[\]=]/.test(s) || /\[class\^="cd-"\]/.test(s) || /\[class\*=" cd-"\]/.test(s);
const comp = join(ROOT, 'css', 'components.css'), base = join(ROOT, 'css', 'base.css');
v.check(existsSync(base), 'css/base.css missing');
let n = 0;
for (const r of parseRules(readFileSync(comp, 'utf8'))) {
  if (r.body == null) { v.fail('at-rule statement in components.css: ' + r.selector); continue; }
  if (r.at.some((a) => /^@keyframes\s/.test(a))) continue;
  // @property registers a custom property of the components (--cd-pon is not inherited); it selects nothing.
  if (r.selector.startsWith('@')) { v.check(/^@property --[\w-]+$/.test(r.selector), 'components.css: at-rule ' + r.selector); continue; }
  for (const s of splitSelectors(r.selector)) {
    n++;
    v.check(hasCd(s), `components.css: global selector ${s}`);
    // A state class is scoped by a cd- component: in the same compound or below a cd- compound, never above it.
    const cs = compounds(s);
    const firstCd = cs.findIndex((c) => /\.cd-[\w-]/.test(c));
    cs.forEach((c, i) => { if (/\.is-/.test(c)) v.check(firstCd >= 0 && firstCd <= i, `components.css: state class outside a cd- component in ${s}`); });
  }
}
if (existsSync(base)) for (const r of parseRules(readFileSync(base, 'utf8'))) {
  v.check(r.body != null && r.at.length === 0, 'base.css: unexpected at-rule ' + (r.at[0] || r.selector));
  for (const s of splitSelectors(r.selector || '')) v.check(!hasCd(s), `base.css: cd- selector ${s} belongs in components.css`);
}
v.info(`${n} selectors of components.css checked`);

// K10 (ds-0b1, closure G2): the custom properties of the package are named --cd-*: no --p, --pon or --cz — declared,
// read by var(), registered by @property or named in the docs — anywhere in the package: its CSS, the token source and
// the built tokens.css (the select-ring token reads the zoom), the catalog sources, its generator and the built page,
// README. --cd-select-ring reads --cd-zoom.
const OLD = /(?<![\w-])--(p|pon|cz)(?![\w-])/g;
const dir = tmp('k10');
const b = buildPackage(dir);
v.check(b.code === 0, 'build failed: ' + b.out.slice(-1500));
const files = [['css', 'components.css'], ['css', 'base.css'], ['tokens', 'tokens.json'], ['build', 'catalog.mjs'], ['README.md'],
  ...['head', 'comp1', 'comp2', 'comp3', 'comp4', 'ex'].map((f) => ['catalog-src', f + '.html'])].map((p) => [p.join('/'), join(ROOT, ...p)])
  .concat([['dist/tokens.css', join(dir, 'dist', 'tokens.css')], ['dist/components.css', join(dir, 'dist', 'components.css')], ['catalog/index.html', join(dir, 'catalog', 'index.html')]]);
for (const [name, f] of files) {
  let text = '';
  try { text = readFileSync(f, 'utf8'); } catch { v.fail(name + ' missing'); continue; }
  const lines = text.split('\n');
  lines.forEach((l, i) => { for (const m of l.matchAll(OLD)) v.fail(`${name}:${i + 1}: ${m[0]} — rename to --cd-*: ${l.trim().slice(0, 120)}`); });
}
try {
  const ring = /--cd-select-ring:([^;]*);/.exec(readFileSync(join(dir, 'dist', 'tokens.css'), 'utf8'))?.[1] || '';
  v.check(/var\(--cd-zoom,1\)/.test(ring), `--cd-select-ring does not read --cd-zoom: ${ring}`);
} catch (e) { v.fail(e.message); }
v.info(`${files.length} files checked for --p, --pon, --cz`);
v.finish();
