# Changelog

Versions follow semver. Before 1.0 a visible change (a new token value or component look) is a minor release, a
fix without a visible effect is a patch, and a renamed or removed token or class is a minor release marked
**Breaking**.

## 0.1.0 — unreleased

- Design tokens in `tokens/tokens.json` (DTCG Format Module 2025.10): pine scale, lime and greens, status colours,
  eight person colours with their badge text colours, dark and light themes, type scales, spacing, control heights,
  radii, shadows, motion, z layers.
- Generated `dist/tokens.css` (CSS custom properties `--cd-*`, theme by the `data-cd-theme` attribute),
  `dist/tokens.mjs` with `dist/tokens.d.mts` (resolved values), `dist/tokens.json`.
- `components.css`: 25 framework-free `cd-*` components; `base.css`: page reset, `.i` icon sizes, `.mono`.
- `catalog/index.html`: the catalog of tokens and component states, built with the package, no script.
