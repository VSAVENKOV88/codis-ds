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
v.finish();
