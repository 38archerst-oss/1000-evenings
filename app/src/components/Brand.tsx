import {HStack} from '@astryxdesign/core/HStack';
import {Text} from '@astryxdesign/core/Text';

/** The Sunset lines symbol with the lowercase wordmark. */
export function Brand() {
  return (
    <HStack gap={2} vAlign="center">
      <picture>
        <source srcSet="/symbol-on-dark.svg" media="(prefers-color-scheme: dark)" />
        <img src="/symbol.svg" alt="" width={28} height={28} />
      </picture>
      <Text type="large" weight="semibold">1000 evenings</Text>
    </HStack>
  );
}
