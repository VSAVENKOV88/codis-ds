// css/components.css + css/base.css = mock v2 components.css with the agreed delta (delta.json css; ds-0a/delta-M.md
// D2.1-D2.3, ds-0a1 BRIEF coordinator decision 3): the global rules move byte for byte, in order, to base.css; the
// rest stays in components.css in order; only the listed replacements differ.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, verdict } from './lib/util.mjs';
import { parseRules } from './lib/css.mjs';
import { FIX, delta } from './lib/mock-model.mjs';

const v = verdict('css-vs-mock');
const key = (r) => (r.at.length ? r.at.join(' / ') + ' / ' : '') + r.selector + (r.body == null ? '' : '{' + r.body + '}');
const mock = parseRules(readFileSync(new URL('components.css', FIX), 'utf8'));
const move = new Set(delta.css.moveToBase);
const expBase = [], expComp = [];
const used = new Set();
for (const r of mock) {
  let body = r.body;
  for (const x of delta.css.replace) {
    if (r.at.length === 0 && r.selector === x.selector) {
      if (!body.includes(x.from)) v.fail(`delta ${x.id}: "${x.from}" not in mock ${x.selector}`);
      body = body.replace(x.from, x.to);
      used.add(x.id);
    }
  }
  const rr = { ...r, body };
  if (r.at.length === 0 && move.has(r.selector)) expBase.push(key(rr)); else expComp.push(key(rr));
}
for (const x of delta.css.replace) v.check(used.has(x.id), `delta ${x.id}: selector ${x.selector} not in the mock`);
v.check(expBase.length === move.size, `mock has ${expBase.length} of ${move.size} rules to move`);
const cmp = (file, exp) => {
  let got;
  try { got = parseRules(readFileSync(join(ROOT, 'css', file), 'utf8')).map(key); } catch (e) { v.fail(`css/${file}: ${e.message}`); return; }
  v.check(got.length === exp.length, `css/${file}: ${got.length} rules, expected ${exp.length}`);
  for (let i = 0; i < Math.max(got.length, exp.length); i++) {
    if (got[i] !== exp[i]) { v.fail(`css/${file} rule ${i + 1}: ${(got[i] || '(none)').slice(0, 200)}\n    expected ${(exp[i] || '(none)').slice(0, 200)}`); break; }
  }
};
cmp('components.css', expComp);
cmp('base.css', expBase);
v.info(`components ${expComp.length} rules, base ${expBase.length} rules`);
v.finish();
