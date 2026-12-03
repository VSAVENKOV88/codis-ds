# Changelog

Versions follow semver. Before 1.0 a visible change (a new token value or component look) is a minor release, a
fix without a visible effect is a patch, and a renamed or removed token or class is a minor release marked
**Breaking**.

## 0.1.0-beta.0 — unreleased

- Design tokens in `tokens/tokens.json` (DTCG Format Module 2025.10): pine scale, lime and greens, status colours,
  eight person colours with their badge text colours, dark and light themes, type scales, spacing, control heights,
  radii, shadows, motion, z layers.
- Generated `dist/tokens.css` (CSS custom properties `--cd-*`, theme by the `data-cd-theme` attribute),
  `dist/tokens.mjs` with `dist/tokens.d.mts` (resolved values), `dist/tokens.json`.
- `components.css`: 25 framework-free `cd-*` components; `base.css`: page reset, `.i` icon sizes, `.mono`.
- `catalog/index.html`: the catalog of tokens and component states, built with the package, no script.
- **Breaking** (against the earlier 0.1.0 drafts): the custom properties of the components are `--cd-p`, `--cd-pon`
  and `--cd-zoom` (were `--p`, `--pon`, `--cz`); `--cd-select-ring` reads `--cd-zoom`.
- Classes `cd-person-1…8` and `cd-badge-{font,figma,image,other}` set the person (badge) colour without `style=""`.
- `.cd-select` (and `--mono`, `--chip`) has the border `--cd-border-strong` at rest, as `.cd-field`.
- Switch and the bar handle of Selection react to a real pointer (`:hover`) and keyboard focus (`:focus-visible`).
- Avatar group `cd-ava-group--stack`: presence as a ring in the person colour around each avatar (gap
  `--cd-ava-gap`, default `--cd-bg`), `.is-editing` with a soft halo, `.is-away` dimmed without the ring, no dot.
- Catalog icon `i-eye` (Lucide `eye`).
- Components keep the system font and colour, and icons inside them their size, stroke and colour, in a canvas frame
  without `base.css`. Indicator and Divider outside another component keep only the font: a standalone Indicator
  draws in the text colour of the frame page (`currentColor`).
- The catalog: the spark icon is drawn for the catalog; the build refuses a person colour without its `-on` token.
