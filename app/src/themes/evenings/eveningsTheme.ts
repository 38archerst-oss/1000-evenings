/**
 * 1000 Evenings theme for Astryx: "Clear Night" (chosen 24 Dec 2026, style options board).
 *
 * Dark first: Night surfaces, Moonlight text, Evening Star gold for the one thing that matters on a screen,
 * Coral only for a glucose spike. A light "Clear Day" set exists for later; the app runs in dark mode (main.tsx).
 * Onest for text, JetBrains Mono for readings so numbers line up like an instrument. Body text 17px for ages 35–65.
 * Flat: no gradients, no glows. The day dial (components/DayDial.tsx) uses these tokens too.
 * Rebuild after every edit: npx astryx theme build src/themes/evenings/eveningsTheme.ts
 */
import {defineTheme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral';

export const eveningsTheme = defineTheme({
  name: 'evenings',
  extends: neutralTheme,
  radius: {base: 6, multiplier: 1.4},
  typography: {
    scale: {base: 17, ratio: 1.2},
    body: {family: 'Onest', fallbacks: 'system-ui, sans-serif'},
    heading: {family: 'Onest', fallbacks: 'system-ui, sans-serif', weight: 'semibold'},
    code: {family: 'JetBrains Mono', fallbacks: 'ui-monospace, monospace'},
  },
  tokens: {
    //                                light (Clear Day)  dark (Clear Night)
    '--color-background-body': ['#F4F6FA', '#0E1726'],
    '--color-background-surface': ['#F4F6FA', '#0E1726'],
    '--color-background-card': ['#FFFFFF', '#162238'],
    '--color-background-popover': ['#FFFFFF', '#1D2C48'],
    '--color-background-muted': ['#E8ECF3', '#1D2C48'],
    '--color-text-primary': ['#0E1726', '#EEF2F7'],
    '--color-text-secondary': ['#4A5870', '#9AA8BC'],
    '--color-icon-primary': ['#0E1726', '#EEF2F7'],
    '--color-icon-secondary': ['#4A5870', '#9AA8BC'],
    '--color-border': ['#DDE3EC', '#24324D'],
    '--color-border-control': ['#B9C3D3', '#33456A'],
    '--color-border-emphasized': ['#7A879C', '#5B6E8F'],
    '--color-accent': ['#0E1726', '#F2C14E'],
    '--color-on-accent': ['#FFFFFF', '#0E1726'],
    '--color-text-accent': ['#7A5A00', '#F2C14E'],
    '--color-icon-accent': ['#7A5A00', '#F2C14E'],
    '--color-accent-muted': ['#FBEFD0', '#3A3320'],
    '--color-error': ['#C23A2B', '#FF7B6B'],
    '--color-text-error': ['#C23A2B', '#FF7B6B'],
    '--color-success': ['#2F6B4F', '#7CC4A0'],
    '--color-text-success': ['#2F6B4F', '#7CC4A0'],
    '--color-warning': ['#8A5E0B', '#F2C14E'],
    '--color-text-warning': ['#8A5E0B', '#F2C14E'],
    '--focus-outline-color': 'var(--color-accent)',
  },
});
