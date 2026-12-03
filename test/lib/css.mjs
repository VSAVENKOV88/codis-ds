// Small CSS reader for guards: comments, strings, nested at-rule blocks. Enough for the package's own CSS
// (no @import, no url(), no nesting of style rules); not a general CSS parser.

export function stripComments(src) {
  let out = '';
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (c === '"' || c === "'") {
      const j = endOfString(src, i);
      out += src.slice(i, j);
      i = j - 1;
    } else if (c === '/' && src[i + 1] === '*') {
      const j = src.indexOf('*/', i + 2);
      if (j < 0) throw new Error('unterminated comment');
      i = j + 1;
    } else out += c;
  }
  return out;
}

function endOfString(src, i) {
  const q = src[i];
  for (let j = i + 1; j < src.length; j++) {
    if (src[j] === '\\') { j++; continue; }
    if (src[j] === q) return j + 1;
  }
  throw new Error('unterminated string');
}

// Splits at top level (outside parentheses, brackets and strings) by the separator character.
export function splitTop(s, sep) {
  const parts = [];
  let depth = 0, cur = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '"' || c === "'") { const j = endOfString(s, i); cur += s.slice(i, j); i = j - 1; continue; }
    if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    if (c === sep && depth === 0) { parts.push(cur); cur = ''; continue; }
    cur += c;
  }
  parts.push(cur);
  return parts;
}

// Returns rules in source order: { at: [at-rule preludes], selector, body }. A block whose prelude starts with
// '@' and contains rules is descended into (@keyframes children carry the @keyframes prelude in `at`); an at-rule
// with a declaration block is a rule whose selector is its prelude.
export function parseRules(src) {
  const text = stripComments(src);
  const rules = [];
  walk(text, 0, text.length, [], rules);
  return rules;
}

function walk(text, from, to, at, rules) {
  let i = from, prelude = '';
  while (i < to) {
    const c = text[i];
    if (c === '"' || c === "'") { const j = endOfString(text, i); prelude += text.slice(i, j); i = j; continue; }
    if (c === '{') {
      const end = matchBrace(text, i);
      const p = prelude.trim();
      // An at-rule whose block holds declarations only (@property, @font-face) is one rule; others hold rules.
      if (p.startsWith('@') && text.slice(i + 1, end).includes('{')) walk(text, i + 1, end, at.concat([p]), rules);
      else rules.push({ at, selector: p, body: text.slice(i + 1, end).trim() });
      prelude = '';
      i = end + 1;
      continue;
    }
    if (c === ';' && prelude.trim().startsWith('@')) { rules.push({ at, selector: prelude.trim(), body: null }); prelude = ''; i++; continue; }
    prelude += c;
    i++;
  }
  if (prelude.trim()) throw new Error('trailing text: ' + prelude.trim().slice(0, 80));
}

function matchBrace(text, open) {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    const c = text[i];
    if (c === '"' || c === "'") { i = endOfString(text, i) - 1; continue; }
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) return i; }
  }
  throw new Error('unbalanced braces');
}

// Declarations of a rule body: [[property, value]] in order, whitespace trimmed.
export function parseDecls(body) {
  return splitTop(body, ';').map((d) => d.trim()).filter(Boolean).map((d) => {
    const k = d.indexOf(':');
    if (k < 0) throw new Error('declaration without colon: ' + d);
    return [d.slice(0, k).trim(), d.slice(k + 1).trim()];
  });
}

export const splitSelectors = (sel) => splitTop(sel, ',').map((s) => s.trim());

// Custom-property declarations of a tokens stylesheet: Map<selector, Map<name, value>>; a name declared twice in
// one selector is reported through `dups`.
export function tokenScopes(src) {
  const scopes = new Map();
  const dups = [];
  for (const r of parseRules(src)) {
    if (r.at.length || r.body == null) throw new Error('unexpected at-rule in tokens css: ' + (r.at[0] || r.selector));
    const m = scopes.get(r.selector) || new Map();
    for (const [k, v] of parseDecls(r.body)) {
      if (m.has(k)) dups.push(r.selector + ' ' + k);
      m.set(k, v);
    }
    scopes.set(r.selector, m);
  }
  return { scopes, dups };
}

// Stylesheet text of parsed rules (inverse of parseRules up to whitespace and comments).
export function serializeRules(rules) {
  let out = '', open = [];
  for (const r of rules) {
    let k = 0;
    while (k < open.length && k < r.at.length && open[k] === r.at[k]) k++;
    while (open.length > k) { out += '}\n'; open.pop(); }
    for (const a of r.at.slice(k)) { out += a + '{\n'; open.push(a); }
    out += r.body == null ? r.selector + ';\n' : r.selector + '{' + r.body + '}\n';
  }
  while (open.length) { out += '}\n'; open.pop(); }
  return out;
}
