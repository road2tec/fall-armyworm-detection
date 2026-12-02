# Themes

## The five themes
| id | Name | Mode | Brand (primary) | Accent | Page background |
|---|---|---|---|---|---|
| `field` (default) | Maize Field | light | forest green `#166534` | maize gold `#fcd34d` | warm white `#faf8f2` |
| `harvest` | Harvest Clay | light | terracotta `#9a3412` | leaf lime `#bef264` | cream `#fdf7f1` |
| `monsoon` | Monsoon Sky | light | rain blue `#075985` | fresh lime `#bef264` | mist `#f4f9fc` |
| `jamun` | Jamun | light | jamun purple `#6b21a8` | marigold `#fcd34d` | lilac white `#faf7fd` |
| `night` | Night Scout | dark | emerald `#34d399` | maize gold `#fcd34d` | deep green-black `#0c1310` |

Risk badge colours (green / amber / red / grey) are the same in every theme, so risk always reads the same way.

## How it works
- `client/src/theme/themes.css` defines every colour as a comma-separated RGB triplet per `[data-theme]` block:
  `--brand-50..950`, `--accent-50..950`, `--bg`, `--tint-1..3` (surface/border tints), `--text`, `--text-soft`,
  `--text-muted`, `--card` (surface), `--glow`, plus semantic tokens (`--primary`, `--on-primary`, `--heading`,
  `--link`, `--side-from/to/text`, `--ok/warn/bad/info` and their `-bg`).
- `client/src/styles.css` maps these onto Bootstrap's own variables (`--bs-*`, button variables, forms, tables),
  so existing Bootstrap classes re-colour without component changes. Use `rgb(var(--x))` or `rgba(var(--x), .5)`.
- `ThemeProvider` sets `data-theme` (and `data-bs-theme`) on `<html>` synchronously, then saves to `localStorage`.
  Unknown stored values fall back to `field`; blocked storage is tolerated.
- A small inline script in `client/index.html` applies the saved theme before first paint. The Express server allows
  it in its Content-Security-Policy by SHA-256 hash, computed from `client/dist/index.html` at startup.
  **Restart the server after changing that script.** (The Vite dev server needs no change.)
- Charts are drawn on canvas, which cannot resolve CSS variables: `useChartColors()` reads computed values and
  `chartOptions()` applies them to ticks, grid, legend and tooltip.

## Add a theme
1. Add a palette entry in `client/src/theme/gen.py` and run `python gen.py` in that folder.
2. Add it to `THEMES` in `client/src/theme/themes.js` (id, names in `en` and `mr`, swatches).
3. Add the id to the list in the inline script in `client/index.html`.
4. Run `npm test` (checks contrast and that the script knows the id; update the "five themes" expectations),
   then `npm run build`, restart the server and run `npm run e2e`.

## Checks
- `npm test` (in `client/`): provider and switcher behaviour, WCAG AA contrast for key colour pairs, inline script.
- `npm run e2e` (in `client/`): needs MongoDB, the ML service on 8001, a build, and sample images in `tests/images/`.
  Uses the installed Chrome and a throwaway database (`faw_e2e`). Output goes to `client/e2e/screenshots/`.
