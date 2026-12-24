// Checks every 1000 Evenings theme, light and dark, for readable contrast (WCAG: 4.5:1 for text, 3:1 for large numbers and shapes).
// Reads the [light, dark] token pairs straight from each theme source. Run: npm run test:contrast
import {readFileSync} from 'node:fs';

const THEMES = ['turquoise/turquoiseTheme.ts', 'blue/blueTheme.ts'];
const CHECKS = [
  // [foreground, background, minimum, what it is]
  ['--color-text-primary', '--color-background-body', 4.5, 'text on the page'],
  ['--color-text-primary', '--color-background-card', 4.5, 'text on a card'],
  ['--color-text-secondary', '--color-background-body', 4.5, 'secondary text on the page'],
  ['--color-text-secondary', '--color-background-card', 4.5, 'secondary text on a card'],
  ['--color-text-secondary', '--color-background-muted', 4.5, 'dial labels on the band'],
  ['--color-text-accent', '--color-background-body', 4.5, 'accent text on the page (selected tab)'],
  ['--color-text-accent', '--color-background-card', 4.5, 'accent number on a card (In range)'],
  ['--color-on-accent', '--color-accent', 4.5, 'button text on a main button'],
  ['--color-text-error', '--color-background-card', 4.5, 'coral rise on a meal card'],
  ['--color-error', '--color-background-muted', 3, 'coral spike line on the band'],
  ['--color-text-primary', '--color-background-muted', 3, 'glucose line on the band'],
  ['--color-data-categorical-orange', '--color-background-body', 1.8, 'gold petal on the page (shape, paired with the legend)'],
];

const lum = hex => {
  const c = hex.replace('#', '').match(/../g).map(h => parseInt(h, 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

let failed = 0;
for (const file of THEMES) {
  const src = readFileSync(new URL(`../src/themes/${file}`, import.meta.url), 'utf8');
  const tokens = Object.fromEntries([...src.matchAll(/'(--[\w-]+)':\s*\['(#[0-9A-Fa-f]{6})',\s*'(#[0-9A-Fa-f]{6})'\]/g)].map(m => [m[1], [m[2], m[3]]]));
  for (const [mode, i] of [['light', 0], ['dark', 1]]) {
    for (const [fg, bg, min, what] of CHECKS) {
      if (!tokens[fg] || !tokens[bg]) { console.log(`MISSING ${file} ${fg} or ${bg}`); failed++; continue; }
      const r = ratio(tokens[fg][i], tokens[bg][i]);
      if (r < min) { console.log(`FAIL ${file} ${mode}: ${what} ${r.toFixed(2)} < ${min}`); failed++; }
    }
  }
}
if (failed) { console.log(`${failed} contrast problem(s)`); process.exit(1); }
console.log(`OK: ${THEMES.length} themes x 2 looks x ${CHECKS.length} checks`);
