import {useEffect, useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {List} from '@astryxdesign/core/List';
import {ListItem} from '@astryxdesign/core/List';
import {Badge} from '@astryxdesign/core/Badge';
import {supabase} from '../lib/supabase';

type Counts = {glucose: number; meals: number; days: number};

export function Today({name}: {name: string}) {
  const [counts, setCounts] = useState<Counts | null>(null);
  useEffect(() => {
    const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    Promise.all([
      supabase.from('glucose_readings').select('id', {count: 'exact', head: true}).gte('measured_at', since),
      supabase.from('meals').select('id', {count: 'exact', head: true}).gte('eaten_at', since),
      supabase.from('activity_daily').select('day', {count: 'exact', head: true}),
    ]).then(([g, m, a]) => setCounts({glucose: g.count ?? 0, meals: m.count ?? 0, days: a.count ?? 0}));
  }, []);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <VStack gap={6}>
      <VStack gap={1}>
        <Heading level={1}>{greeting}, {name}</Heading>
        <Text color="secondary">{new Date().toLocaleDateString('en-AU', {weekday: 'long', day: 'numeric', month: 'long'})}</Text>
      </VStack>
      <VStack>
        <List edge="outset">
          <ListItem label="Glucose, last 24 hours" description="From your Dexcom once it is connected"
            endContent={<Badge label={counts ? `${counts.glucose} readings` : '…'} />} />
          <ListItem label="Meals, last 24 hours" description="Photograph meals from the Log tab"
            endContent={<Badge label={counts ? `${counts.meals} meals` : '…'} />} />
          <ListItem label="Watch and phone activity" description="Steps, sleep and workouts through Health Connect"
            endContent={<Badge label={counts ? `${counts.days} days` : '…'} />} />
        </List>
      </VStack>
      <Text color="secondary">Glucose, meals and activity start flowing in during the next build phases.</Text>
    </VStack>
  );
}
