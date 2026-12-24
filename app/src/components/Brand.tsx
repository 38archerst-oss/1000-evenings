import {HStack} from '@astryxdesign/core/HStack';
import {Text} from '@astryxdesign/core/Text';

/**
 * The Sunset lines symbol, drawn inline so it takes the theme's colours:
 * the sun is the accent (turquoise or blue), the lines are the text colour.
 */
export function BrandSymbol({size = 30}: {size?: number}) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <g transform="translate(0 -6)">
        <path d="M22 50 A28 28 0 0 1 78 50 Z" fill="var(--color-accent)" />
        <rect x="10" y="56" width="80" height="8" rx="4" fill="var(--color-text-primary)" />
        <rect x="22" y="69" width="56" height="8" rx="4" fill="var(--color-text-primary)" />
        <rect x="36" y="82" width="28" height="8" rx="4" fill="var(--color-text-primary)" />
      </g>
    </svg>
  );
}

/** The symbol with the lowercase wordmark: sign-in and loading screens. */
export function Brand() {
  return (
    <HStack gap={2} vAlign="center">
      <BrandSymbol />
      <Text type="large" weight="semibold">1000 evenings</Text>
    </HStack>
  );
}
