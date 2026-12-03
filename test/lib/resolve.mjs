// Literal value of every name as seen inside one theme: theme and shadow-scope declarations over root ones,
// var(--cd-x) substituted recursively. `scopes` is Map<'root'|'dark'|'light'|'themed', Map<'--cd-x', css>>.
// Names in `keep` stay as their CSS text (composites whose references are kept).
export function resolveIn(scopes, theme, keep = new Set()) {
  const all = new Map([...(scopes.get('root') || []), ...(scopes.get(theme) || []), ...(scopes.get('themed') || [])]);
  const sub = (v, seen) => v.replace(/var\(--cd-([\w-]+)\)/g, (_, n) => {
    const k = '--cd-' + n;
    if (seen.has(k)) throw new Error('cycle at ' + k);
    if (!all.has(k)) throw new Error('unknown ' + k);
    return sub(all.get(k), new Set([...seen, k]));
  });
  const res = new Map();
  for (const [k, v] of all) res.set(k, keep.has(k) ? v : sub(v, new Set([k])));
  return res;
}
