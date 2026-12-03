// P5: LICENSE is the MIT license text (opensource.org/license/mit) with a year and a copyright holder.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, verdict } from './lib/util.mjs';

const MIT = `MIT License

Copyright (c) <YEAR> <HOLDER>

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`;
const v = verdict('license');
let text = '';
try { text = readFileSync(join(ROOT, 'LICENSE'), 'utf8'); } catch { v.fail('LICENSE missing'); }
if (text) {
  const m = /^Copyright \(c\) (\d{4}(?:-\d{4})?) (\S.*)$/m.exec(text);
  if (v.check(m, 'no "Copyright (c) <year> <holder>" line')) {
    v.check(text === MIT.replace('<YEAR>', m[1]).replace('<HOLDER>', m[2]), 'LICENSE differs from the MIT text');
    v.info(`MIT, ${m[1]}, ${m[2]}`);
  }
}

// P5 for the icons of the catalog (owner's variant A, G7): every symbol of catalog-src/sprite.svg names its source
// (data-src: lucide:<icon>, codis — the CoDis mark from the shell code, own — drawn for the catalog); THIRD_PARTY.md
// carries the ISC notice of Lucide verbatim and names every Lucide icon used.
const ISC = "ISC License\n\nCopyright (c) for portions of Lucide are held by Cole Bemis 2013-2022 as part of Feather (MIT). All other copyright (c) for Lucide are held by Lucide Contributors 2022.\n\nPermission to use, copy, modify, and/or distribute this software for any\npurpose with or without fee is hereby granted, provided that the above\ncopyright notice and this permission notice appear in all copies.\n\nTHE SOFTWARE IS PROVIDED \"AS IS\" AND THE AUTHOR DISCLAIMS ALL WARRANTIES\nWITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF\nMERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR\nANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES\nWHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN\nACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF\nOR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.\n";
let third = '', sprite = '';
try { third = readFileSync(join(ROOT, 'THIRD_PARTY.md'), 'utf8'); } catch { v.fail('THIRD_PARTY.md missing'); }
try { sprite = readFileSync(join(ROOT, 'catalog-src', 'sprite.svg'), 'utf8'); } catch { v.fail('catalog-src/sprite.svg missing'); }
if (third) v.check(third.includes(ISC), 'THIRD_PARTY.md has no verbatim ISC notice of Lucide');
const symbols = [...sprite.matchAll(/<symbol\b[^>]*>/g)].map((m) => m[0]);
v.check(symbols.length > 0, 'sprite has no symbols');
for (const s of symbols) {
  const id = /\bid="([^"]+)"/.exec(s)?.[1], src = /\bdata-src="([^"]+)"/.exec(s)?.[1];
  if (!v.check(src && /^(lucide:[a-z0-9-]+|codis|own)$/.test(src), `symbol ${id}: data-src ${src} is not lucide:<icon>, codis or own`)) continue;
  if (src.startsWith('lucide:')) v.check(third.includes('`' + src.slice(7) + '`'), `symbol ${id}: Lucide icon ${src.slice(7)} not named in THIRD_PARTY.md`);
}
v.info(`${symbols.length} icons`);

// K2 (ds-0b1): the Lucide list of THIRD_PARTY.md is exactly the set of lucide:* icons of the sprite (an icon that
// left the sprite leaves the notice too); THIRD_PARTY.md and the "### Catalog" section of README.md name every icon
// that is not from Lucide (codis, own) by its symbol id, so neither says the icons are all from Lucide.
const used = new Set(symbols.map((s) => /\bdata-src="lucide:([a-z0-9-]+)"/.exec(s)?.[1]).filter(Boolean));
const listed = new Set([.../Icons used:\s*([^\n]*)/.exec(third)?.[1].matchAll(/`([a-z0-9-]+)`/g) || []].map((m) => m[1]));
for (const n of listed) v.check(used.has(n), `THIRD_PARTY.md names Lucide icon ${n}, which no symbol of the sprite uses`);
for (const n of used) v.check(listed.has(n), `THIRD_PARTY.md "Icons used" does not list ${n}`);
let readme = '';
try { readme = readFileSync(join(ROOT, 'README.md'), 'utf8'); } catch { v.fail('README.md missing'); }
const catalogSec = readme.split(/\n### /).find((s) => s.startsWith('Catalog')) || '';
const notLucide = symbols.filter((s) => !/\bdata-src="lucide:/.test(s)).map((s) => /\bid="([^"]+)"/.exec(s)?.[1]);
for (const id of notLucide) {
  v.check(third.includes('`' + id + '`'), `THIRD_PARTY.md does not name the non-Lucide icon ${id}`);
  v.check(catalogSec.includes('`' + id + '`'), `README "### Catalog" does not name the non-Lucide icon ${id}`);
}

// K12 (ds-0b1): the compiled Tailwind preflight of the frame-page guard is third-party (MIT, Tailwind Labs); the fixture
// carries its license notice verbatim.
let pre = '';
try { pre = readFileSync(join(ROOT, 'test', 'fixtures', 'frame', 'tailwind-preflight-3.4.19.css'), 'utf8'); } catch { v.fail('test/fixtures/frame/tailwind-preflight-3.4.19.css missing'); }
if (pre) v.check(pre.includes(MIT.replace('Copyright (c) <YEAR> <HOLDER>', 'Copyright (c) Tailwind Labs, Inc.')), 'Tailwind preflight fixture has no verbatim MIT notice of Tailwind Labs');
v.info(`${used.size} Lucide icons, not from Lucide: ${notLucide.join(', ')}`);
v.finish();
