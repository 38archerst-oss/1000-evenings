import type {ReactNode} from 'react';
import {HStack} from '@astryxdesign/core/HStack';
import {Icon} from '@astryxdesign/core/Icon';
import {ChevronDownIcon, ChevronRightIcon, ChevronUpIcon} from '@heroicons/react/24/outline';

/**
 * The end of a tappable row: its value (if any) and a chevron, so people can see there is more behind it.
 * "opens" (the default): it opens a panel or form. "expands": it opens in place; isOpen flips the arrow.
 */
export function TapCue({children, kind = 'opens', isOpen = false}: {children?: ReactNode; kind?: 'opens' | 'expands'; isOpen?: boolean}) {
  const icon = kind === 'opens' ? ChevronRightIcon : isOpen ? ChevronUpIcon : ChevronDownIcon;
  return (
    <HStack gap={2} vAlign="center">
      {children}
      <Icon icon={icon} color="accent" size="sm" />
    </HStack>
  );
}
