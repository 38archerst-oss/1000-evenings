/**
 * Insights: "Your discoveries", things the person's own numbers have shown, collected like cards. New ones (not yet
 * seen on this phone) are marked New. Shows a short note on how to find the first one when there are none yet.
 */
import {useEffect, useMemo} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {List, ListItem} from '@astryxdesign/core/List';
import {Icon} from '@astryxdesign/core/Icon';
import {LightBulbIcon} from '@heroicons/react/24/outline';
import type {Insights} from '../../lib/insightsData';
import {discoveries, markSeen, seenDiscoveries} from '../../lib/discoveries';
import {useUnits} from '../../lib/units';

export function Discoveries({data}: {data: Insights}) {
  const u = useUnits();
  const list = useMemo(() => discoveries(data, u), [data, u]);
  const seen = useMemo(() => seenDiscoveries(), []); // read once, so "New" stays visible this visit
  useEffect(() => { if (list.length) { const t = setTimeout(() => markSeen(list.map(d => d.id)), 3000); return () => clearTimeout(t); } }, [list]);
  return (
    <VStack gap={2}>
      <VStack gap={1}>
        <Heading level={2}>Your discoveries</Heading>
        <Text type="supporting">{list.length ? 'What your own meals and readings have shown so far.' : 'Log meals for a week or two with your sensor on, and what works for you will start to show here.'}</Text>
      </VStack>
      {list.length > 0 && (
        <List edge="outset">
          {list.map(d => (
            <ListItem key={d.id} startContent={<Icon icon={LightBulbIcon} color="accent" />} label={d.title} description={d.text}
              endContent={seen.has(d.id) ? undefined : <Text size="sm" weight="semibold">New</Text>} />
          ))}
        </List>
      )}
    </VStack>
  );
}
