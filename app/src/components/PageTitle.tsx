import type {ReactNode} from 'react';
import {HStack} from '@astryxdesign/core/HStack';
import {VStack} from '@astryxdesign/core/VStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {BrandSymbol} from './Brand';

/** Every tab's title: the page name (and an optional line under it) on the left, the logo symbol on the right. */
export function PageTitle({title, subtitle, action}: {title: string; subtitle?: string; action?: ReactNode}) {
  return (
    <HStack justify="between" vAlign="center" gap={3}>
      <VStack gap={1}>
        <Heading level={1}>{title}</Heading>
        {subtitle && <Text color="secondary">{subtitle}</Text>}
      </VStack>
      <HStack gap={2} vAlign="center">
        {action}
        <BrandSymbol size={44} />
      </HStack>
    </HStack>
  );
}
