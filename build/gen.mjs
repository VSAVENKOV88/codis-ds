#!/usr/bin/env node
// Build of the package: tokens/tokens.json -> dist/tokens.css, tokens.mjs, tokens.d.mts, tokens.json; css/*.css
// copied to dist/. Usage: node build/gen.mjs [--src <tokens.json>] [--out <dir>].
// The whole source compiles before anything is written, and each file is written to a temporary name in the
// output directory and renamed, so a refused source or a parallel build never leaves a half-written dist.
import { readFileSync, writeFileSync, renameSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { compile, emitCss, emitMjs, emitDts, emitJson, readSource, TokenError } from './tokens-lib.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 && args[i + 1] ? resolve(args[i + 1]) : d; };
const src = opt('--src', join(ROOT, 'tokens', 'tokens.json'));
const out = opt('--out', join(ROOT, 'dist'));

let files;
try {
  const doc = readSource(src);
  const model = compile(doc);
  files = {
    'tokens.css': emitCss(model),
    'tokens.mjs': emitMjs(model),
    'tokens.d.mts': emitDts(model),
    'tokens.json': emitJson(doc),
    'components.css': readFileSync(join(ROOT, 'css', 'components.css'), 'utf8'),
    'base.css': readFileSync(join(ROOT, 'css', 'base.css'), 'utf8'),
  };
} catch (e) {
  console.error('gen: ' + (e instanceof TokenError ? 'tokens: ' : '') + e.message);
  process.exit(1);
}
mkdirSync(out, { recursive: true });
for (const [name, text] of Object.entries(files)) {
  const tmp = join(out, `.${name}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`);
  try {
    writeFileSync(tmp, text);
    renameSync(tmp, join(out, name));
  } catch (e) {
    rmSync(tmp, { force: true });
    throw e;
  }
}
console.error(`gen: ${Object.keys(files).length} files -> ${out}`);
