// P2/G1 (export ./tokens.json): dist/tokens.json, published as "the token source (DTCG)", is the source
// tokens/tokens.json itself — the same JSON value, nothing dropped or added by the build — and every token in it
// has a $value and a $type on itself or on a group above it (DTCG Format Module §5.2.2), so another DTCG tool can
// read the export without the generator.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { ROOT, buildTo, tmp, verdict } from './lib/util.mjs';

const v = verdict('dist-tokens-json');
const src = JSON.parse(readFileSync(join(ROOT, 'tokens', 'tokens.json'), 'utf8'));
const out = tmp('djson');
const b = buildTo(out);
if (v.check(b.code === 0, 'build failed: ' + b.out.slice(-1500))) {
  let got = null;
  try { got = JSON.parse(readFileSync(join(out, 'tokens.json'), 'utf8')); } catch (e) { v.fail('dist/tokens.json is not JSON: ' + e.message); }
  if (got) {
    v.check(isDeepStrictEqual(got, src), 'dist/tokens.json differs from tokens/tokens.json');
    let n = 0;
    const walk = (node, path, type) => {
      for (const [k, t] of Object.entries(node)) {
        if (k.startsWith('$') || t === null || typeof t !== 'object' || Array.isArray(t)) continue;
        const p = path ? path + '.' + k : k;
        const ty = t.$type || type;
        if ('$value' in t) {
          // One row per value: the token's $value plus one per extra theme mode (cc.codis modes).
          const modes = t.$extensions && t.$extensions['cc.codis'] && t.$extensions['cc.codis'].modes;
          n += 1 + (modes && typeof modes === 'object' ? Object.keys(modes).length : 0);
          // An alias may take its type from the token it refers to (§5.2.2); only literal values need a type.
          const alias = typeof t.$value === 'string' && /^\{[^{}]+\}$/.test(t.$value);
          v.check(ty || alias, `${p}: no $type on the token or its groups`);
        } else walk(t, p, ty);
      }
    };
    walk(got, '', got.$type);
    v.check(n === 196, `dist/tokens.json: ${n} token values, expected 196 (mock v2 187 rows + delta 9)`);
    v.info(`${n} token values in dist/tokens.json`);
  }
}
v.finish();
