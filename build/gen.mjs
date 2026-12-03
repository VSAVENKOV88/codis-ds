#!/usr/bin/env node
// Build of the package: tokens/tokens.json -> dist/tokens.css, tokens.mjs, tokens.d.mts, tokens.json; css/*.css
// copied to dist/; catalog-src/ -> catalog/index.html (build/catalog.mjs).
// Usage: node build/gen.mjs [--src <tokens.json>] [--out <dist dir>] [--catalog <catalog dir>]. Without --out the
// catalog goes to catalog/ of the package; with --out it is built only when --catalog names its directory.
// Everything compiles before anything is written; then every file is written to a temporary name next to its
// target, and only when all of them are written are they renamed into place. A refused source or a failed write
// leaves the previous set untouched; a parallel build never leaves a half-written file.
import { readFileSync, writeFileSync, renameSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname, basename, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { compile, emitCss, emitMjs, emitDts, emitJson, readSource, TokenError } from './tokens-lib.mjs';
import { buildCatalog } from './catalog.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 && args[i + 1] ? resolve(args[i + 1]) : d; };
const src = opt('--src', join(ROOT, 'tokens', 'tokens.json'));
const out = opt('--out', join(ROOT, 'dist'));
const catalogDir = opt('--catalog', args.includes('--out') ? null : join(ROOT, 'catalog'));

let files;
try {
  const doc = readSource(src);
  const model = compile(doc);
  files = {
    [join(out, 'tokens.css')]: emitCss(model),
    [join(out, 'tokens.mjs')]: emitMjs(model),
    [join(out, 'tokens.d.mts')]: emitDts(model),
    [join(out, 'tokens.json')]: emitJson(doc),
    [join(out, 'components.css')]: readFileSync(join(ROOT, 'css', 'components.css'), 'utf8'),
    [join(out, 'base.css')]: readFileSync(join(ROOT, 'css', 'base.css'), 'utf8'),
  };
  if (catalogDir) files[join(catalogDir, 'index.html')] = buildCatalog(ROOT, doc, model);
} catch (e) {
  console.error('gen: ' + (e instanceof TokenError ? 'tokens: ' : '') + e.message);
  process.exit(1);
}
const tag = `${process.pid}.${randomBytes(4).toString('hex')}`;
const temps = [];
try {
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(dirname(file), { recursive: true });
    const tmp = join(dirname(file), `.${basename(file)}.${tag}.tmp`);
    temps.push([tmp, file]);
    writeFileSync(tmp, text);
  }
} catch (e) {
  for (const [tmp] of temps) rmSync(tmp, { force: true });
  console.error('gen: write failed, previous files kept: ' + e.message);
  process.exit(1);
}
for (const [tmp, file] of temps) renameSync(tmp, file);
console.error(`gen: ${temps.length} files -> ${out}${catalogDir ? ', ' + catalogDir : ''}`);
