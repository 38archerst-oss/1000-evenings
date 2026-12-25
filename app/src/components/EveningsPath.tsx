/**
 * "Your evenings" on Today: the path of 1000 evenings. A leaf lights up for each evening the person logged dinner or
 * walked after 5 pm. The total only grows; missed evenings are never counted against them. Tapping opens the whole
 * path (the last 8 weeks) and the milestones. Private to the person (not shown when viewing family).
 */
import {useEffect, useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Card} from '@astryxdesign/core/Card';
import {Button} from '@astryxdesign/core/Button';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {List, ListItem} from '@astryxdesign/core/List';
import {Icon} from '@astryxdesign/core/Icon';
import {CheckCircleIcon} from '@heroicons/react/24/solid';
import {supabase} from '../lib/supabase';
import {PREVIEW, sampleWeeks} from '../lib/previewData';
import {eveningDays, eveningStats, MILESTONES, pathMessage, type EveningStats} from '../lib/progress';
import {dayOfLocal, hourOfLocal} from './insights/charts';
import {PETAL} from './DayDial';

const DAY = 864e5;

/** One leaf: lit for an evening that counted, a faint outline otherwise. */
function Leaf({lit, size = 18, label}: {lit: boolean; size?: number; label?: string}) {
  return (
    <svg width={size} height={size} viewBox="-12 -24 24 26" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <path d={PETAL} fill={lit ? 'var(--color-data-categorical-orange)' : 'none'}
        stroke={lit ? 'none' : 'var(--color-text-secondary)'} strokeOpacity={0.45} strokeWidth={1.4} />
    </svg>
  );
}

async function loadDays(uid: string): Promise<Set<string>> {
  if (PREVIEW) {
    const s = sampleWeeks();
    return eveningDays({meals: s.meals.map(m => ({t: Date.parse(m.eaten_at), mealType: m.meal_type})), walks: s.workouts.map(w => ({t: Date.parse(w.start_at)}))}, hourOfLocal, dayOfLocal);
  }
  const [{data: meals}, {data: workouts}] = await Promise.all([
    supabase.from('meals').select('eaten_at, meal_type').eq('user_id', uid).order('eaten_at', {ascending: false}).limit(5000),
    supabase.from('workouts').select('start_at').eq('user_id', uid).order('start_at', {ascending: false}).limit(5000),
  ]);
  return eveningDays({
    meals: ((meals ?? []) as {eaten_at: string; meal_type: string | null}[]).map(m => ({t: Date.parse(m.eaten_at), mealType: m.meal_type})),
    walks: ((workouts ?? []) as {start_at: string}[]).map(w => ({t: Date.parse(w.start_at)})),
  }, hourOfLocal, dayOfLocal);
}

export function EveningsPath({uid, refreshKey}: {uid: string; refreshKey: number}) {
  const [days, setDays] = useState<Set<string> | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => { loadDays(uid).then(setDays, () => setDays(new Set())); }, [uid, refreshKey]);
  if (!days) return null;
  const s = eveningStats(days, Date.now(), dayOfLocal);
  return (
    <Card padding={4}>
      <VStack gap={3}>
        <HStack justify="between" vAlign="center">
          <VStack gap={0}>
            <Text weight="semibold">Your evenings</Text>
            <Text type="supporting">{s.total} of 1000</Text>
          </VStack>
          <Button variant="ghost" size="sm" label="See your path" clickAction={() => setOpen(true)} />
        </HStack>
        <HStack gap={0.5} justify="between" aria-label={`The last 14 evenings: ${s.recent.filter(r => r.done).length} counted`}>
          {s.recent.map(r => <Leaf key={r.day} lit={r.done} />)}
        </HStack>
        <Text>{pathMessage(s)}{s.total > 1 && !s.fresh ? ` ${s.last7} of the last 7 evenings.` : ''}</Text>
      </VStack>
      <BottomSheet isOpen={open} onOpenChange={o => !o && setOpen(false)} label="Your path of evenings" padding={4} height="tall">
        <PathDetail s={s} days={days} onClose={() => setOpen(false)} />
      </BottomSheet>
    </Card>
  );
}

function PathDetail({s, days, onClose}: {s: EveningStats; days: Set<string>; onClose: () => void}) {
  // The last 8 weeks, Monday to Sunday, newest week at the bottom.
  const today = new Date(); today.setHours(12, 0, 0, 0);
  const monday = new Date(today.getTime() - ((today.getDay() + 6) % 7) * DAY);
  const weeks = Array.from({length: 8}, (_, w) => Array.from({length: 7}, (_, d) => {
    const t = monday.getTime() - (7 - w) * 7 * DAY + d * DAY;
    const day = dayOfLocal(t);
    return {day, done: days.has(day), future: t > today.getTime()};
  }));
  const prevAt = s.reached.length ? s.reached[s.reached.length - 1].at : 0;
  const fmt = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString('en-AU', {day: 'numeric', month: 'short', year: 'numeric'});
  return (
    <VStack gap={4}>
      <HStack justify="between" vAlign="center"><Heading level={2}>Your path</Heading><Button variant="ghost" label="Close" clickAction={onClose} /></HStack>
      <VStack gap={1}>
        <Text size="lg" weight="semibold">{s.total} evenings</Text>
        {s.next && <ProgressBar label={`${s.next.left} more to reach ${s.next.at}`} value={s.total - prevAt} max={s.next.at - prevAt} />}
      </VStack>
      <VStack gap={1}>
        <HStack justify="between">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <Text key={i} type="supporting">{d}</Text>)}</HStack>
        {weeks.map((w, i) => (
          <HStack key={i} justify="between">
            {w.map(c => (c.future ? <svg key={c.day} width={22} height={22} aria-hidden="true" /> : <Leaf key={c.day} lit={c.done} size={22} label={`${fmt(c.day)}${c.done ? ', counted' : ''}`} />))}
          </HStack>
        ))}
        <Text type="supporting">The last 8 weeks.</Text>
      </VStack>
      <VStack gap={1}>
        <Text weight="semibold">Milestones</Text>
        <List edge="outset">
          {MILESTONES.filter(m => m <= (s.next?.at ?? 1000) || s.reached.some(r => r.at === m)).slice(0, s.reached.length + 2).map(m => {
            const r = s.reached.find(x => x.at === m);
            return <ListItem key={m} label={`${m} evening${m === 1 ? '' : 's'}`} description={r ? `Reached ${fmt(r.day)}` : `${m - s.total} to go`}
              endContent={r ? <Icon icon={CheckCircleIcon} color="accent" /> : undefined} />;
          })}
        </List>
      </VStack>
      <Text type="supporting">An evening counts when you log dinner, or walk or exercise after 5 pm. Missing a day never takes anything away: your path only grows.</Text>
    </VStack>
  );
}
