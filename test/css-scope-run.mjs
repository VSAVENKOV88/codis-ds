// C3: every selector of css/components.css carries a cd- class or [data-cd-theme]; a state class .is-* appears
// only in a compound with a cd- class; global selectors live only in css/base.css. Components CSS goes into a
// canvas frame's document (arc 6, G-11), where a global reset would restyle the user's page.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, verdict } from './lib/util.mjs';
import { parseRules, splitSelectors, splitTop } from './lib/css.mjs';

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
const hasCd = (s) => /\.cd-[\w-]/.test(s) || /\[data-cd-theme[\]=]/.test(s);
const comp = join(ROOT, 'css', 'components.css'), base = join(ROOT, 'css', 'base.css');
v.check(existsSync(base), 'css/base.css missing');
let n = 0;
for (const r of parseRules(readFileSync(comp, 'utf8'))) {
  if (r.body == null) { v.fail('at-rule statement in components.css: ' + r.selector); continue; }
  if (r.at.some((a) => /^@keyframes\s/.test(a))) continue;
  for (const s of splitSelectors(r.selector)) {
    n++;
    v.check(hasCd(s), `components.css: global selector ${s}`);
    for (const c of compounds(s)) if (/\.is-/.test(c)) v.check(/\.cd-[\w-]/.test(c), `components.css: state class without cd- in ${s}`);
  }
}
if (existsSync(base)) for (const r of parseRules(readFileSync(base, 'utf8'))) {
  v.check(r.body != null && r.at.length === 0, 'base.css: unexpected at-rule ' + (r.at[0] || r.selector));
  for (const s of splitSelectors(r.selector || '')) v.check(!hasCd(s), `base.css: cd- selector ${s} belongs in components.css`);
}
v.info(`${n} selectors of components.css checked`);
void splitTop;
v.finish();
