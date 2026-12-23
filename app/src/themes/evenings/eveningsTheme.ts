/**
 * 1000 Evenings theme for Astryx. Source of truth for the brand: ../../../../DESIGN.md and brand/brand.md.
 *
 * Warm Sand surfaces, Nightfall for text and every primary action, Amber only for small warm highlights,
 * Crimson only for a glucose spike. Flat and soft: no gradients, no glows.
 * Rebuild after every edit: npx astryx theme build src/themes/evenings/eveningsTheme.ts
 */
import {defineTheme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral';

export const eveningsTheme = defineTheme({
  name: 'evenings',
  extends: neutralTheme,
  // Rounded, soft corners (cards about 20px, controls about 12px).
  radius: {base: 6, multiplier: 1.4},
  typography: {
    body: {family: 'Plus Jakarta Sans', fallbacks: 'system-ui, sans-serif'},
    heading: {family: 'Figtree', fallbacks: 'system-ui, sans-serif'},
  },
  tokens: {
    //                                light (DESIGN.md)  dark (Weighed Meals Log dark mode)
    '--color-background-body': ['#FAF6F0', '#0F2029'],
    '--color-background-surface': ['#FAF6F0', '#0F2029'],
    '--color-background-card': ['#F1EBE2', '#172E3A'],
    '--color-background-popover': ['#FFFDF9', '#172E3A'],
    '--color-background-muted': ['#F1EBE2', '#1C3542'],
    '--color-text-primary': ['#142A36', '#F1EBE2'],
    '--color-text-secondary': ['#3E5560', '#A9B4BA'],
    '--color-icon-primary': ['#142A36', '#F1EBE2'],
    '--color-icon-secondary': ['#4F6470', '#A9B4BA'],
    '--color-border': ['#E2DCD1', '#27424F'],
    '--color-border-control': ['#C9C1B4', '#3A5866'],
    '--color-border-emphasized': ['#8A8173', '#5D7A87'],
    '--color-accent': ['#142A36', '#EFA84F'],
    '--color-on-accent': ['#FFFDF9', '#142A36'],
    '--color-text-accent': ['#142A36', '#EFA84F'],
    '--color-icon-accent': ['#142A36', '#EFA84F'],
    '--color-accent-muted': ['#FBE7CB', '#3A3222'],
    '--color-error': ['#C93B2B', '#F07A6B'],
    '--color-text-error': ['#C93B2B', '#F07A6B'],
    '--color-success': ['#2F6B4F', '#7CC4A0'],
    '--color-text-success': ['#2F6B4F', '#7CC4A0'],
    '--color-warning': ['#9B5A12', '#EFA84F'],
    '--color-text-warning': ['#9B5A12', '#EFA84F'],
    '--focus-outline-color': 'var(--color-accent)',
  },
});
