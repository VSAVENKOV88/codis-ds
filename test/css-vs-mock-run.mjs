// css/components.css + css/base.css = mock v2 components.css with the agreed delta (delta.json css; ds-0a/delta-M.md
// D2.1-D2.6, coordinator decisions 1-3): the global rules move byte for byte, in order, to base.css; the rest stays
// in components.css in order; only the listed replacements and additions differ.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, verdict } from './lib/util.mjs';
import { parseRules } from './lib/css.mjs';
import { expectedCssRules } from './lib/mock-model.mjs';

const v = verdict('css-vs-mock');
const key = (r) => (r.at.length ? r.at.join(' / ') + ' / ' : '') + r.selector + (r.body == null ? '' : '{' + r.body + '}');
const { comp, base, errs } = expectedCssRules();
for (const e of errs) v.fail(e);
const expComp = comp.map(key), expBase = base.map(key);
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
