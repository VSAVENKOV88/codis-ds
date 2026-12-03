// P3: package.json of a public package that the canvas installer (--ignore-scripts) and others install safely:
// name @codis-ds/core (owner 2026-12-03: «да, @codis-ds/core»), no install-time scripts, no dependencies or peerDependencies (React
// wrappers come in ds-0b), sideEffects ["*.css"], license MIT, type module, repository codis-ds, devDependencies
// exactly playwright 1.60.0 and typescript 5.9.3 (pinned).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, verdict } from './lib/util.mjs';

const v = verdict('package-json');
const p = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
v.check(p.name === '@codis-ds/core', 'name ' + p.name);
v.check(/^\d+\.\d+\.\d+(?:-beta\.\d+)?$/.test(p.version || ''), 'version ' + p.version);
v.check(p.type === 'module', 'type ' + p.type);
v.check(p.license === 'MIT', 'license ' + p.license);
v.check(JSON.stringify(p.sideEffects) === '["*.css"]', 'sideEffects ' + JSON.stringify(p.sideEffects));
const repo = typeof p.repository === 'string' ? p.repository : p.repository && p.repository.url;
v.check(/github\.com\/VSAVENKOV88\/codis-ds(\.git)?$/.test(repo || ''), 'repository ' + repo);
for (const s of ['preinstall', 'install', 'postinstall', 'prepare', 'preprepare', 'postprepare']) v.check(!(p.scripts || {})[s], `scripts.${s} must not exist`);
v.check(!p.dependencies || Object.keys(p.dependencies).length === 0, 'dependencies must be empty');
v.check(!p.peerDependencies, 'peerDependencies belong to ds-0b');
v.check(!p.optionalDependencies && !p.bundleDependencies && !p.bundledDependencies, 'no optional or bundled dependencies');
v.check(JSON.stringify(p.devDependencies) === JSON.stringify({ playwright: '1.60.0', typescript: '5.9.3' }), 'devDependencies ' + JSON.stringify(p.devDependencies));
v.check((p.scripts || {}).prepack === 'npm run build', 'scripts.prepack must build dist');
v.check(Array.isArray(p.files) && !p.files.some((f) => /^catalog(?!\/index\.html$)|catalog-src|test|tokens\/|css\/|build|scripts/.test(f)), 'files ' + JSON.stringify(p.files));
v.check(!p.private, 'package must not be private');
v.finish();
