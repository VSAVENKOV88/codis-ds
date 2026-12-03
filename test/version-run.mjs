// P6: package.json version equals the top release entry of CHANGELOG.md ("## X.Y.Z …"), and it is semver.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, verdict } from './lib/util.mjs';

const v = verdict('version');
const p = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
let cl = '';
try { cl = readFileSync(join(ROOT, 'CHANGELOG.md'), 'utf8'); } catch { v.fail('CHANGELOG.md missing'); }
const m = /^## \[?(\d+\.\d+\.\d+(?:-[\w.]+)?)\]?/m.exec(cl);
if (v.check(m, 'CHANGELOG.md has no "## X.Y.Z" entry')) v.check(m[1] === p.version, `CHANGELOG top ${m[1]}, package.json ${p.version}`);
v.check(/^\d+\.\d+\.\d+(?:-[\w.]+)?$/.test(p.version || ''), 'version is not semver: ' + p.version);
v.finish();
