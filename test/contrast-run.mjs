// T5, T6: the 26 contrast pairs of the mock catalog (catalog.js.part ctTable: 14 dark, 12 light) on the package's
// token values. Text pairs need 4.5 (WCAG 2.2 SC 1.4.3), the control border pair 3 (SC 1.4.11). The disabled pairs
// are printed and marked "inactive" without a threshold (SC 1.4.3 exception for inactive UI components).
import { join } from 'node:path';
import { ROOT, verdict } from './lib/util.mjs';
import { resolveIn } from './lib/resolve.mjs';
import { contrast } from './lib/color.mjs';

const PAIRS = {
  dark: [['text', 'bg'], ['text', 'surface'], ['text-2', 'surface'], ['text-3', 'surface'], ['text-3', 'bg'], ['text', 'field'],
    ['accent', 'surface'], ['text-on-accent', 'accent'], ['err', 'surface'], ['err', 'err-bg'], ['warn', 'warn-bg'],
    ['ok', 'surface-raised'], ['disabled-text', 'disabled-bg', 'inactive'], ['border-strong', 'surface', 3]],
  light: [['text', 'bg'], ['text', 'surface'], ['text-2', 'bg'], ['text-3', 'bg'], ['link', 'surface'], ['text-on-accent', 'accent'],
    ['err', 'surface'], ['err', 'err-bg'], ['warn', 'warn-bg'], ['ok', 'surface'], ['disabled-text', 'disabled-bg', 'inactive'],
    ['border-strong', 'surface', 3]],
};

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
