// P4 (secrets): gitleaks over the git tree and the npm archive, as a stream on stdin to the pinned image without
// network (the scheme of figma-codis react-render-server/tools/secrets/scan.js). A fresh random canary of the
// built-in aws-access-token rule ends the stream: if it is not found, the scanner did not read the stream and the
// guard is red, not green. Values are never printed — only rule, file and a sha256 prefix. Needs a running Docker.
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes, createHash } from 'node:crypto';
import { verdict } from './lib/util.mjs';
import { treeFiles, archiveFiles, readText } from './lib/files.mjs';

const IMAGE = 'zricethezav/gitleaks:v8.30.1@sha256:c00b6bd0aeb3071cbcb79009cb16a60dd9e0a7c60e2be9ab65d25e6bc8abbb7f';
const v = verdict('secrets');
const sha12 = (s) => createHash('sha256').update(String(s)).digest('hex').slice(0, 12);

const dv = spawnSync('docker', ['version', '--format', '{{.Server.Version}}'], { encoding: 'utf8' });
if (!v.check(dv.status === 0, 'Docker is not running: the gitleaks guard needs it')) { v.finish(); process.exit(); }

let files = [];
try { files = [...treeFiles(), ...archiveFiles()]; } catch (e) { v.fail(e.message); }
const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const canary = 'aws_key = AKIA' + Array.from(randomBytes(16), (b) => A[b % A.length]).join('');
// One line of the stream per source line, separated by empty lines: gitleaks reads stdin in chunks and cuts them
// at a double newline (scan.js: values were cut mid-way otherwise). marks: [first stream line, file].
const marks = [];
let line = 1, text = '';
const add = (name, s) => {
  marks.push([line, name]);
  const body = s.split('\n').join('\n\n') + '\n\n';
  line += (body.match(/\n/g) || []).length;
  text += body;
};
for (const f of files) { const s = readText(f); if (s != null) add(f.name, s); }
add('(canary)', canary);
const fileAt = (n) => { let r = '?'; for (const [l, name] of marks) if (l <= n) r = name; return r; };

const res = await new Promise((resolve) => {
  const c = spawn('docker', ['run', '--rm', '-i', '--network', 'none', IMAGE, 'stdin', '--no-banner', '--log-level', 'error',
    '--report-format', 'json', '--report-path', '-', '--exit-code', '0'], { stdio: ['pipe', 'pipe', 'pipe'] });
  let out = '', err = '';
  c.stdout.on('data', (b) => { out += b; });
  c.stderr.on('data', (b) => { err += b; });
  c.stdin.on('error', () => {});
  c.on('close', (code) => resolve({ code, out, err }));
  c.stdin.end(text);
});
if (v.check(res.code === 0, `gitleaks exit ${res.code}: ${res.err.slice(0, 500)}`)) {
  let found = [];
  try { found = JSON.parse(res.out || '[]'); } catch { v.fail('gitleaks report is not JSON'); }
  let canaryHit = false;
  for (const f of found) {
    const where = fileAt(f.StartLine);
    if (where === '(canary)') { canaryHit = true; continue; }
    v.fail(`finding ${f.RuleID} in ${where} (sha256 ${sha12(f.Secret)})`);
  }
  v.check(canaryHit, 'canary not found: gitleaks did not read the whole stream');
  v.info(`${files.length} files, ${line} stream lines, ${found.length} findings incl. canary`);
}
v.finish();
