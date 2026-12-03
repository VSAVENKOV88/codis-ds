// G6: the generated files stand alone — no @import, url(), source map comment, absolute or file: path; the shell
// vendors dist/*.css as files (analysis §2.6) and the canvas installer reads @import (cssLists.js).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { ROOT, buildTo, listFiles, tmp, verdict } from './lib/util.mjs';

const v = verdict('dist-selfcontained');
const out = tmp('g6');
const b = buildTo(out);
if (v.check(b.code === 0, 'build failed: ' + b.out.slice(-1500))) {
  for (const f of listFiles(out)) {
    const s = readFileSync(join(out, f), 'utf8');
    if (f.endsWith('.css')) {
      v.check(!/@import/i.test(s), `${f}: @import`);
      v.check(!/url\s*\(/i.test(s), `${f}: url()`);
    }
    v.check(!/sourceMappingURL/.test(s), `${f}: sourceMappingURL`);
    v.check(!/file:\/\//.test(s), `${f}: file:// path`);
    for (const p of [ROOT, homedir(), '/Users/', '/home/', '/private/', 'C:\\\\']) v.check(!s.includes(p), `${f}: contains ${p}`);
  }
}
v.finish();
