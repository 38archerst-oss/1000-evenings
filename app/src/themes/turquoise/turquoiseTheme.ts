/**
 * 1000 Evenings "Turquoise" theme, the default (chosen 24 Dec 2026): Lagoon by day, Deep Lagoon at night.
 * Type, radius and fonts match the other themes; only colours change. Gold stays for meals
 * (--color-data-categorical-orange) and coral only for a glucose spike, in every theme.
 * Rebuild after every edit: npx astryx theme build src/themes/turquoise/turquoiseTheme.ts
 */
import {defineTheme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral';

export const turquoiseTheme = defineTheme({
  name: 'turquoise',
  extends: neutralTheme,
  // Same type and shape in every 1000 Evenings theme (keep in step with ../evenings, turquoise and blue).
  radius: {base: 6, multiplier: 1.4},
  typography: {
    scale: {base: 17, ratio: 1.2},
    body: {family: 'Onest', fallbacks: 'system-ui, sans-serif'},
    heading: {family: 'Onest', fallbacks: 'system-ui, sans-serif', weight: 'semibold'},
    code: {family: 'JetBrains Mono', fallbacks: 'ui-monospace, monospace'},
  },
  tokens: {
    //                                light (Lagoon)  dark (Deep Lagoon)
    '--color-background-body': ['#E7F6F3', '#0A2426'],
    '--color-background-surface': ['#E7F6F3', '#0A2426'],
    '--color-background-card': ['#FFFFFF', '#103236'],
    '--color-background-popover': ['#FFFFFF', '#17444A'],
    '--color-background-muted': ['#C9EBE5', '#17444A'],
    '--color-text-primary': ['#0B3533', '#EAF6F5'],
    '--color-text-secondary': ['#466764', '#93B5B2'],
    '--color-icon-primary': ['#0B3533', '#EAF6F5'],
    '--color-icon-secondary': ['#466764', '#93B5B2'],
    '--color-border': ['#CBE4DF', '#1E4A4F'],
    '--color-border-control': ['#9CC7C0', '#2C6168'],
    '--color-border-emphasized': ['#5E8A85', '#4F8A90'],
    '--color-accent': ['#0D7A71', '#5EE0D3'],
    '--color-on-accent': ['#FFFFFF', '#0A2426'],
    '--color-text-accent': ['#0D7A71', '#5EE0D3'],
    '--color-icon-accent': ['#0D7A71', '#5EE0D3'],
    '--color-accent-muted': ['#D3F0EB', '#164A4C'],
    '--color-error': ['#C23A2B', '#FF8A7A'],
    '--color-text-error': ['#C23A2B', '#FF8A7A'],
    '--color-data-categorical-orange': ['#E7A332', '#F2C14E'],
    '--focus-outline-color': 'var(--color-accent)',
  },
});
