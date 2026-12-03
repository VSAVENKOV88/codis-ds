// The guard runner (npm test = scripts/guards.mjs): finds *-run.mjs (not under fixtures/), judges each by its exit
// code, prints "FAIL <name> (…)" for every red and the last line "TOTAL: G green · R red · N total", exits non-zero
// on red, and runs only the named guards with --only <name>. The chain's guardRerun reads exactly these lines.
import { join } from 'node:path';
import { ROOT, run, verdict } from './lib/util.mjs';

const v = verdict('runner');
const R = join(ROOT, 'scripts', 'guards.mjs');
const FIX = join(ROOT, 'test', 'fixtures', 'runner');
const go = (...a) => run(process.execPath, [R, '--root', FIX, ...a], { cwd: ROOT });
const last = (s) => s.trim().split('\n').pop();

const all = go();
v.check(all.code !== 0, 'a red guard must make the runner exit non-zero');
v.check(/^FAIL bad-run \(/m.test(all.out), 'no "FAIL bad-run (" line:\n' + all.out);
v.check(!/^FAIL ok-run/m.test(all.out), 'ok-run reported red');
v.check(!/hidden-run/.test(all.out), 'a guard under fixtures/ was run');
v.check(last(all.out) === 'TOTAL: 1 green · 1 red · 2 total', 'last line: ' + last(all.out));
v.check(/broken on purpose/.test(all.out), 'the output of a red guard is not shown');

const one = go('--only', 'ok-run');
v.check(one.code === 0, '--only ok-run: exit ' + one.code);
v.check(last(one.out) === 'TOTAL: 1 green · 0 red · 1 total', '--only ok-run last line: ' + last(one.out));
const bad = go('--only', 'bad-run');
v.check(bad.code !== 0 && last(bad.out) === 'TOTAL: 0 green · 1 red · 1 total', '--only bad-run: ' + last(bad.out));
const none = go('--only', 'no-such-run');
v.check(none.code !== 0 && /^FAIL no-such-run \(/m.test(none.out), '--only of an unknown guard must be red: ' + none.out);
const list = go('--list');
v.check(list.code === 0 && list.out.trim().split('\n').sort().join(',') === 'bad-run,ok-run', '--list: ' + list.out);
v.finish();
