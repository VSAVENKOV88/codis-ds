// P4 (personal data): no home directory, user name in a path, host name or git e-mail of the machine that runs the
// guard in the git tree or in the npm archive (public repository and package). The values are read at run time
// (os.homedir, os.userInfo, os.hostname, git config) and never written into the repository.
import { homedir, userInfo, hostname } from 'node:os';
import { ROOT, run, verdict } from './lib/util.mjs';
import { treeFiles, archiveFiles, readText } from './lib/files.mjs';

const v = verdict('personal-paths');
const user = userInfo().username;
const host = hostname();
const needles = [homedir(), '/Users/' + user + '/', '/home/' + user + '/', host, host.replace(/\.local$/i, '')];
for (const scope of ['--global', '--local']) {
  const e = run('git', ['config', scope, 'user.email'], { cwd: ROOT }).stdout.trim();
  if (e) needles.push(e);
}
const list = [...new Set(needles.filter((n) => n && n.length >= 4))];
let files = [];
try { files = [...treeFiles(), ...archiveFiles()]; } catch (e) { v.fail(e.message); }
v.check(files.length > 0, 'no files to scan');
for (const f of files) {
  const s = readText(f);
  if (s == null) continue;
  const low = s.toLowerCase();
  list.forEach((n, i) => v.check(!low.includes(n.toLowerCase()), `${f.name}: contains personal value #${i + 1} (${['home', 'mac path', 'linux path', 'host', 'short host', 'git email'][Math.min(i, 5)]})`));
}
v.info(`${files.length} files, ${list.length} values`);
v.finish();
