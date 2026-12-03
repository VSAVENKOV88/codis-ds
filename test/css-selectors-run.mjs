// C1: the selectors of css/components.css ∪ css/base.css are the selectors of mock v2 components.css (
// as a multiset, @keyframes steps included): moving rules to base.css (D2.3) and the declaration edits of the delta
// (D2.1, D2.2, D2.4, D2.5, D2.8) change no selector; selectors change only where the delta adds a rule (D2.6, D2.10,
// ds-0b1 frame contract), replaces a selector (D2.9) or renames a custom property in an @property prelude (D2.7).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, verdict } from './lib/util.mjs';
import { parseRules, splitSelectors } from './lib/css.mjs';
import { read, expectedCssRules } from './lib/mock-model.mjs';

const v = verdict('css-selectors');
const sels = (rules) => rules.flatMap((r) => r.selector.startsWith('@') ? [r.selector] : splitSelectors(r.selector).map((s) => (r.at.length ? r.at.join(' / ') + ' / ' : '') + s));
const count = (list) => list.reduce((m, s) => m.set(s, (m.get(s) || 0) + 1), new Map());
const exp = expectedCssRules();
for (const e of exp.errs) v.fail(e);
const want = count(sels(exp.comp.concat(exp.base)));
let got;
try {
  got = count(['components.css', 'base.css'].flatMap((f) => sels(parseRules(readFileSync(join(ROOT, 'css', f), 'utf8')))));
} catch (e) { v.fail(e.message); got = new Map(); }
for (const [s, n] of want) v.check(got.get(s) === n, `selector ${s}: ${got.get(s) || 0} in the package, ${n} in the mock + delta`);
for (const [s, n] of got) v.check(want.has(s), `selector ${s}: ${n} in the package, not in the mock`);
v.info(`${[...want.values()].reduce((a, b) => a + b, 0)} selectors expected`);
v.finish();
