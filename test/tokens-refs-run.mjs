// T4: every alias in tokens/tokens.json points to an existing token, there are no cycles, and the theme group has
// a dark value ($value) and a light value (cc.codis modes.light) for every token — the key sets of both themes are
// equal. Read from the source file directly, independent of the generator.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, verdict } from './lib/util.mjs';

const v = verdict('tokens-refs');
const doc = JSON.parse(readFileSync(join(ROOT, 'tokens', 'tokens.json'), 'utf8'));
const tokens = new Map(); // path -> token object
(function walk(node, path) {
  for (const [k, val] of Object.entries(node)) {
    if (k.startsWith('$') || val === null || typeof val !== 'object') continue;
    const p = path ? path + '.' + k : k;
    if ('$value' in val) tokens.set(p, val);
    else walk(val, p);
  }
})(doc, '');
const refsOf = (x) => JSON.stringify(x).match(/\{[^{}"]+\}/g) || [];
const ext = (t) => (t.$extensions && t.$extensions['cc.codis']) || {};
const deps = new Map();
for (const [p, t] of tokens) {
  const all = [...refsOf(t.$value), ...refsOf(ext(t).modes || {}), ...refsOf(ext(t).css || '')];
  deps.set(p, all.map((r) => r.slice(1, -1)));
  for (const r of all) v.check(tokens.has(r.slice(1, -1)), `${p}: alias ${r} points to no token`);
}
const state = new Map();
function visit(p, stack) {
  if (state.get(p) === 2) return;
  if (state.get(p) === 1) { v.fail('cycle: ' + stack.concat(p).join(' -> ')); return; }
  state.set(p, 1);
  for (const d of deps.get(p) || []) if (tokens.has(d)) visit(d, stack.concat(p));
  state.set(p, 2);
}
for (const p of tokens.keys()) visit(p, []);
const theme = doc.theme || {};
const themeTokens = Object.entries(theme).filter(([k]) => !k.startsWith('$'));
v.check(themeTokens.length === 32, `theme group has ${themeTokens.length} tokens, expected 32`);
const modes = (ext(theme).modes || []);
v.check(JSON.stringify(modes) === '["dark","light"]', `theme group modes ${JSON.stringify(modes)}, expected ["dark","light"]`);
for (const [k, t] of themeTokens) {
  const m = ext(t).modes || {};
  v.check(t.$value !== undefined, `theme.${k}: no dark $value`);
  v.check(Object.keys(m).join() === 'light', `theme.${k}: modes ${JSON.stringify(Object.keys(m))}, expected exactly light`);
}
v.info(`${tokens.size} tokens, ${[...deps.values()].flat().length} aliases checked`);
v.finish();
