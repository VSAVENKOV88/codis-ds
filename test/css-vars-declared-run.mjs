// C5: every var(--cd-*) of dist/components.css, dist/base.css and the built catalog/index.html (its style element
// and style attributes) is declared in dist/tokens.css (invariant §2.5 p.2), or is a component input (INPUT_PROPS:
// set by the page on the element, K10 ds-0b1); an input is read by components.css and never declared as a token.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildPackage, tmp, verdict } from './lib/util.mjs';
import { tokenScopes } from './lib/css.mjs';
import { INPUT_PROPS } from './lib/catalog.mjs';

const v = verdict('css-vars-declared');
const dir = tmp('c5');
const b = buildPackage(dir);
if (v.check(b.code === 0, 'build failed: ' + b.out.slice(-1500))) {
  const declared = new Set([...tokenScopes(readFileSync(join(dir, 'dist', 'tokens.css'), 'utf8')).scopes.values()].flatMap((m) => [...m.keys()]));
  let used = 0;
  for (const f of ['dist/components.css', 'dist/base.css', 'catalog/index.html']) {
    let text = '';
    try { text = readFileSync(join(dir, f), 'utf8'); } catch { v.fail(f + ' missing'); continue; }
    const names = new Set((text.match(/var\(\s*--cd-[\w-]+/g) || []).map((m) => m.replace(/^var\(\s*/, '')));
    used += names.size;
    for (const n of names) v.check(declared.has(n) || INPUT_PROPS.includes(n), `${f}: ${n} is not declared in tokens.css`);
    if (f === 'dist/components.css') for (const n of INPUT_PROPS) v.check(names.has(n), `${f}: the component input ${n} is not read`);
  }
  v.check(used > 0, 'no var(--cd-*) found');
  for (const n of INPUT_PROPS) v.check(!declared.has(n), `tokens.css declares ${n}, a component input`);
  v.info(`${declared.size} declared, ${used} used (per file)`);
}
v.finish();
