/**
 * 1000 Evenings "Blue" theme: Sky by day, Blue Hour at night. Same rules as the turquoise theme;
 * only colours change. Rebuild after every edit: npx astryx theme build src/themes/blue/blueTheme.ts
 */
import {defineTheme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral';

export const blueTheme = defineTheme({
  name: 'blue',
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
    //                                light (Sky)  dark (Blue Hour)
    '--color-background-body': ['#EAF3FD', '#12284A'],
    '--color-background-surface': ['#EAF3FD', '#12284A'],
    '--color-background-card': ['#FFFFFF', '#1A3560'],
    '--color-background-popover': ['#FFFFFF', '#234472'],
    '--color-background-muted': ['#D3E6FA', '#234472'],
    '--color-text-primary': ['#0D2540', '#EEF4FB'],
    '--color-text-secondary': ['#4B6380', '#A8BCD6'],
    '--color-icon-primary': ['#0D2540', '#EEF4FB'],
    '--color-icon-secondary': ['#4B6380', '#A8BCD6'],
    '--color-border': ['#D0DFF0', '#2B4C7C'],
    '--color-border-control': ['#A3BCD8', '#3A5E92'],
    '--color-border-emphasized': ['#6683A6', '#6A8BB8'],
    '--color-accent': ['#1F6CC8', '#8CCBFF'],
    '--color-on-accent': ['#FFFFFF', '#12284A'],
    '--color-text-accent': ['#1F6CC8', '#8CCBFF'],
    '--color-icon-accent': ['#1F6CC8', '#8CCBFF'],
    '--color-accent-muted': ['#D6E6FA', '#26467A'],
    '--color-error': ['#C23A2B', '#FF8A7A'],
    '--color-text-error': ['#C23A2B', '#FF8A7A'],
    '--color-data-categorical-orange': ['#E7A332', '#F2C14E'],
    '--focus-outline-color': 'var(--color-accent)',
  },
});
