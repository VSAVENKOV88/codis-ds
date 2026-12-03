// T2, T3: the CSS value of every token (literal or alias) equals mock v2 + delta byte for byte, the `ls` extras of
// the display scale included (--cd-display-1-ls …). Descriptions are not compared.
import { join } from 'node:path';
import { ROOT, verdict } from './lib/util.mjs';
import { expectedScopes } from './lib/mock-model.mjs';

const v = verdict('tokens-values');
const { compile, readSource } = await import('../build/tokens-lib.mjs');
const model = compile(readSource(join(ROOT, 'tokens', 'tokens.json')));
let n = 0, ls = 0;
for (const [scope, m] of expectedScopes()) {
  const got = model.scopes.get(scope) || new Map();
  for (const [k, val] of m) {
    n++;
    if (/-ls$/.test(k)) ls++;
    v.check(got.get(k) === val, `${scope} ${k}: ${JSON.stringify(got.get(k))}, expected ${JSON.stringify(val)}`);
  }
}
v.check(ls === 5, `expected 5 -ls names (display-1…3, heading, title), model has ${ls}`);
v.info(`compared ${n} declarations (${ls} letter-spacing extras)`);
v.finish();
