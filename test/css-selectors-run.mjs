// C1: the selectors of css/components.css ∪ css/base.css are the selectors of mock v2 components.css (
// as a multiset, @keyframes steps included): moving rules to base.css (D2.3) and the declaration edits of the delta
// (D2.1, D2.2, D2.4, D2.5) change no selector; the only added rule is the @property registration D2.6.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, verdict } from './lib/util.mjs';
import { parseRules, splitSelectors } from './lib/css.mjs';
import { read, delta } from './lib/mock-model.mjs';

const v = verdict('css-selectors');
const sels = (rules) => rules.flatMap((r) => r.selector.startsWith('@') ? [r.selector] : splitSelectors(r.selector).map((s) => (r.at.length ? r.at.join(' / ') + ' / ' : '') + s));
const count = (list) => list.reduce((m, s) => m.set(s, (m.get(s) || 0) + 1), new Map());
const want = count(sels(parseRules(read('components.css'))).concat((delta.css.add || []).map((a) => parseRules(a.rule)[0].selector)));
let got;
try {
  got = count(['components.css', 'base.css'].flatMap((f) => sels(parseRules(readFileSync(join(ROOT, 'css', f), 'utf8')))));
} catch (e) { v.fail(e.message); got = new Map(); }
for (const [s, n] of want) v.check(got.get(s) === n, `selector ${s}: ${got.get(s) || 0} in the package, ${n} in the mock + delta`);
for (const [s, n] of got) v.check(want.has(s), `selector ${s}: ${n} in the package, not in the mock`);
v.info(`${[...want.values()].reduce((a, b) => a + b, 0)} selectors expected`);
v.finish();
