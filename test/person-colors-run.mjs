// T7, T8: every person colour has at least 3:1 against the dark canvas (WCAG 2.2 SC 1.4.11; principle 9), and its
// badge text token person-N-on (white or on-lime, owner 2026-12-03 item 3) has at least 4.5:1 on that colour.
// ΔE (CIE76) to the nearest other person is printed only: the owner set no threshold (item 4); T2 pins values.
import { join } from 'node:path';
import { ROOT, verdict } from './lib/util.mjs';
import { resolveIn } from './lib/resolve.mjs';
import { contrast, deltaE } from './lib/color.mjs';

const v = verdict('person-colors');
const { compile, readSource } = await import('../build/tokens-lib.mjs');
const model = compile(readSource(join(ROOT, 'tokens', 'tokens.json')));
const r = resolveIn(model.scopes, 'dark');
const canvas = r.get('--cd-canvas');
const allowedText = new Set([r.get('--cd-white'), r.get('--cd-on-lime')]);
const people = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => ({ i, c: r.get(`--cd-person-${i}`), on: r.get(`--cd-person-${i}-on`) }));
for (const p of people) {
  if (!v.check(p.c && p.on, `person-${p.i}: colour or person-${p.i}-on missing`)) continue;
  const frame = contrast(p.c, canvas), text = contrast(p.on, p.c);
  let near = null, nd = Infinity;
  for (const o of people) if (o !== p && o.c) { const d = deltaE(p.c, o.c); if (d < nd) { nd = d; near = o.i; } }
  v.info(`person-${p.i} ${p.c}: canvas ${frame.toFixed(2)}, text ${p.on} ${text.toFixed(2)}, nearest person-${near} ΔE ${nd.toFixed(1)}`);
  v.check(frame >= 3, `person-${p.i} ${p.c} against canvas ${canvas}: ${frame.toFixed(2)} < 3`);
  v.check(allowedText.has(p.on), `person-${p.i}-on is ${p.on}, expected white or on-lime`);
  v.check(text >= 4.5, `person-${p.i}: badge text ${p.on} on ${p.c} ${text.toFixed(2)} < 4.5`);
}
v.finish();
