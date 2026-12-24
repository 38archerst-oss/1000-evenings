import type {ComponentType, SVGProps} from 'react';
import {HStack} from '@astryxdesign/core/HStack';
import {VStack} from '@astryxdesign/core/VStack';
import {Button} from '@astryxdesign/core/Button';
import {Text} from '@astryxdesign/core/Text';
import {Icon} from '@astryxdesign/core/Icon';

type Icon = ComponentType<SVGProps<SVGSVGElement>>;
export type NavItem = {value: string; label: string; icon: Icon; selectedIcon: Icon};

/** Phone-style bottom navigation: five equal targets, icon above a short label. */
export function BottomNav({items, value, onChange}: {items: NavItem[]; value: string; onChange: (v: string) => void}) {
  return (
    <HStack as="nav" aria-label="Main" justify="between" gap={0}>
      {items.map(item => {
        const selected = item.value === value;
        return (
          <Button key={item.value} variant="ghost" size="lg" label={item.label} width="20%" style={{height: 56}} aria-current={selected ? 'page' : undefined}
            onClick={() => onChange(item.value)}>
            <VStack gap={0.5} hAlign="center">
              <Icon icon={selected ? item.selectedIcon : item.icon} size="lg" color={selected ? 'accent' : 'secondary'} />
              <Text type="supporting" size="xsm" weight={selected ? 'semibold' : 'normal'} color={selected ? 'accent' : 'secondary'}>
                {item.label}
              </Text>
            </VStack>
          </Button>
        );
      })}
    </HStack>
  );
}
