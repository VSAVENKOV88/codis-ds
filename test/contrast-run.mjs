// T5, T6: the 26 contrast pairs of the mock catalog (catalog.js.part ctTable: 14 dark, 12 light) on the package's
// token values. Text pairs need 4.5 (WCAG 2.2 SC 1.4.3), the control border pair 3 (SC 1.4.11). The disabled pairs
// are printed and marked "inactive" without a threshold (SC 1.4.3 exception for inactive UI components).
import { join } from 'node:path';
import { ROOT, verdict } from './lib/util.mjs';
import { resolveIn } from './lib/resolve.mjs';
import { contrast } from './lib/color.mjs';
import { read } from './lib/mock-model.mjs';

// The pairs are read from the mock catalog script (fixture catalog.js.part, ctTable calls); a disabled pair is
// "inactive" (SC 1.4.3 exception), a third element is the threshold of a non-text pair.
const PAIRS = {};
for (const m of read('catalog.js.part').matchAll(/ctTable\('ct-(dark|light)','\1',(\[\[.*?\]\])\);/g)) {
  PAIRS[m[1]] = JSON.parse(m[2].replace(/'/g, '"')).map(([fg, bg, min]) => [fg, bg, /^disabled-/.test(fg) ? 'inactive' : min]);
}


const v = verdict('contrast');
const { compile, readSource } = await import('../build/tokens-lib.mjs');
const model = compile(readSource(join(ROOT, 'tokens', 'tokens.json')));
let judged = 0, inactive = 0;
for (const [theme, pairs] of Object.entries(PAIRS)) {
  const r = resolveIn(model.scopes, theme);
  for (const [fg, bg, rule] of pairs) {
    const a = r.get('--cd-' + fg), b = r.get('--cd-' + bg);
    if (!v.check(a && b, `${theme} ${fg}/${bg}: token missing`)) continue;
    const c = contrast(a, b);
    if (rule === 'inactive') { inactive++; v.info(`${theme} ${fg}/${bg} ${a}/${b} ${c.toFixed(2)} inactive (no threshold)`); continue; }
    const min = rule || 4.5;
    judged++;
    v.info(`${theme} ${fg}/${bg} ${a}/${b} ${c.toFixed(2)} (min ${min})`);
    v.check(c >= min, `${theme} ${fg}/${bg}: ${c.toFixed(2)} < ${min}`);
  }
}
v.check(judged === 24 && inactive === 2, `pairs judged ${judged}, inactive ${inactive}; expected 24 and 2`);
v.finish();
