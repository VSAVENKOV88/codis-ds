// G1: the declarations of the generated dist/tokens.css (selector -> name -> value) equal the approved baked CSS of
// mock v2 (<style id="cd-tokens-static">, fixture tokens-static.html) + delta. File layout is free; every name is
// declared once per selector.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildTo, tmp, verdict } from './lib/util.mjs';
import { tokenScopes } from './lib/css.mjs';
import { expectedStaticScopes, expectedScopes, SCOPE_SELECTOR } from './lib/mock-model.mjs';

const v = verdict('gen-equals-mock');
const exp = expectedStaticScopes();
// The two forms of the mock (token table and baked CSS) must agree, or the fixture itself is wrong.
for (const [k, m] of expectedScopes()) {
  const s = exp.get(SCOPE_SELECTOR[k]);
  v.check(s && JSON.stringify([...s]) === JSON.stringify([...m]), `fixture: token table and baked css differ in ${SCOPE_SELECTOR[k]}`);
}
const out = tmp('g1');
const b = buildTo(out);
if (v.check(b.code === 0, 'build failed: ' + b.out.slice(-1500))) {
  const { scopes, dups } = tokenScopes(readFileSync(join(out, 'tokens.css'), 'utf8'));
  for (const d of dups) v.fail('declared twice: ' + d);
  for (const sel of new Set([...exp.keys(), ...scopes.keys()])) {
    const e = exp.get(sel), g = scopes.get(sel);
    if (!v.check(e && g, `selector ${sel}: ${e ? 'missing in dist/tokens.css' : 'not in the mock'}`)) continue;
    for (const [k, val] of e) v.check(g.get(k) === val, `${sel} ${k}: ${JSON.stringify(g.get(k))}, expected ${JSON.stringify(val)}`);
    for (const k of g.keys()) v.check(e.has(k), `${sel}: extra ${k}`);
  }
  v.info(`selectors ${[...scopes.keys()].join(' | ')}; declarations ${[...scopes.values()].reduce((a, m) => a + m.size, 0)}`);
}
v.finish();
