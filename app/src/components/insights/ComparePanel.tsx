/**
 * Compare: put two things side by side. Four ready-made kinds, each with two numbers, a small chart and one honest
 * sentence, or "N more needed" when there isn't enough data yet. The same maths will back the coach's answers.
 */
import {useMemo, useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Grid} from '@astryxdesign/core/Grid';
import {Selector} from '@astryxdesign/core/Selector';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {compareRises, foodKey, summarise, typicalDay, type RiseComparison} from '../../lib/glucoseMetrics';
import type {Insights as Data, MealInsight} from '../../lib/insightsData';
import {useUnits} from '../../lib/units';
import {track} from '../../lib/analytics';
import {clean, hourOfLocal, inWindow, PairBars, Stat, TypicalDayChart, windowChoices, type Window} from './charts';

type Kind = 'periods' | 'foods' | 'walk' | 'weekdays';
const KINDS: {value: Kind; label: string}[] = [
  {value: 'periods', label: 'Two periods'},
  {value: 'foods', label: 'Two foods'},
  {value: 'walk', label: 'With and without a walk'},
  {value: 'weekdays', label: 'Weekdays and weekends'},
];

const hasFood = (m: MealInsight, key: string) => (m.items ?? []).some(i => foodKey(i.name) === key);
const rises = (ms: MealInsight[]) => ms.map(m => m.response!.rise);

export function ComparePanel({data, isOpen, onClose}: {data: Data; isOpen: boolean; onClose: () => void}) {
  const [kind, setKind] = useState<Kind>('periods');
  return (
    <BottomSheet isOpen={isOpen} onOpenChange={o => !o && onClose()} label="Compare" padding={4} height="tall">
      <VStack gap={4}>
        <HStack justify="between" vAlign="center">
          <Heading level={2}>Compare</Heading>
          <Button variant="ghost" label="Close" clickAction={onClose} />
        </HStack>
        <Selector label="What to compare" value={kind} options={KINDS}
          onChange={v => { if (v) { setKind(v as Kind); track('insights_compare', {source: v}); } }} />
        {kind === 'periods' && <ComparePeriods data={data} />}
        {kind === 'foods' && <CompareFoods data={data} />}
        {kind === 'walk' && <CompareWalk data={data} />}
        {kind === 'weekdays' && <CompareWeekdays data={data} />}
      </VStack>
    </BottomSheet>
  );
}

/** "A rose 0.8 less than B" and so on, or what is still missing. */
function RiseResult({c, aLabel, bLabel}: {c: RiseComparison; aLabel: string; bLabel: string}) {
  const u = useUnits();
  return (
    <VStack gap={3}>
      <Grid columns={2} gap={3}>
        <Stat label={aLabel} value={c.a.median == null ? '–' : u.d(c.a.median)} sub={`${c.a.n} meal${c.a.n === 1 ? '' : 's'}`} accent />
        <Stat label={bLabel} value={c.b.median == null ? '–' : u.d(c.b.median)} sub={`${c.b.n} meal${c.b.n === 1 ? '' : 's'}`} />
      </Grid>
      {c.a.median != null && c.b.median != null && <PairBars a={{label: aLabel, mmol: c.a.median}} b={{label: bLabel, mmol: c.b.median}} />}
      <Text>{c.enough
        ? Math.abs(c.difference!) < 0.3
          ? `About the same: a typical rise of ${u.d(c.a.median!)} and ${u.d(c.b.median!)} ${u.unit}.`
          : `${aLabel} rose ${u.d(Math.abs(c.difference!)).slice(1)} ${u.unit} ${c.difference! < 0 ? 'less' : 'more'} than ${bLabel}, typically.`
        : `Not enough yet: ${[c.needA && `${c.needA} more ${aLabel.toLowerCase()} meal${c.needA === 1 ? '' : 's'}`, c.needB && `${c.needB} more ${bLabel.toLowerCase()} meal${c.needB === 1 ? '' : 's'}`].filter(Boolean).join(' and ')} with full sensor data.`}</Text>
      <Text type="supporting">Typical rise in {u.unit} from before the meal to its peak. Meals with another meal within 2 hours are left out.</Text>
    </VStack>
  );
}

function ComparePeriods({data}: {data: Data}) {
  const u = useUnits();
  const choices = useMemo(() => windowChoices(), []);
  const [a, setA] = useState(choices[0].key), [b, setB] = useState(choices[1].key);
  const A = choices.find(c => c.key === a)!, B = choices.find(c => c.key === b)!;
  const side = (w: Window) => {
    const pts = data.series.filter(p => inWindow(p.t, w));
    const ms = clean(data.meals).filter(m => inWindow(Date.parse(m.eaten_at), w));
    return {sum: summarise(pts), bins: typicalDay(pts, hourOfLocal), rise: compareRises(rises(ms), []).a};
  };
  const sa = side(A), sb = side(B);
  const opts = choices.map(c => ({value: c.key, label: c.label}));
  const diff = sa.sum && sb.sum ? sa.sum.mean - sb.sum.mean : null;
  return (
    <VStack gap={3}>
      <Grid columns={2} gap={2}>
        <Selector label="First" value={a} options={opts} onChange={v => v && setA(v)} />
        <Selector label="Second" value={b} options={opts} onChange={v => v && setB(v)} />
      </Grid>
      {!sa.sum || !sb.sum ? <Text color="secondary">Not enough sensor readings in {!sa.sum ? A.label.toLowerCase() : B.label.toLowerCase()} yet.</Text> : (
        <>
          <Grid columns={2} gap={3}>
            <Stat label={`Average, ${A.label.toLowerCase()}`} value={u.g(sa.sum.mean)} sub={`${sa.sum.in39to10}% in range`} accent />
            <Stat label={`Average, ${B.label.toLowerCase()}`} value={u.g(sb.sum.mean)} sub={`${sb.sum.in39to10}% in range`} />
            <Stat label="Typical meal rise" value={sa.rise.median == null ? '–' : u.d(sa.rise.median)} sub={`${sa.rise.n} meals`} accent />
            <Stat label="Typical meal rise" value={sb.rise.median == null ? '–' : u.d(sb.rise.median)} sub={`${sb.rise.n} meals`} />
          </Grid>
          <TypicalDayChart bins={sb.bins} compare={sa.bins} />
          <Text type="supporting">Typical day. Solid: {B.label.toLowerCase()}. Dashed: {A.label.toLowerCase()}.</Text>
          <Text>{Math.abs(diff!) < 0.2 ? 'The two averages are about the same.'
            : `${A.label} averaged ${u.d(Math.abs(diff!)).slice(1)} ${u.unit} ${diff! < 0 ? 'lower' : 'higher'}, with ${sa.sum.in39to10}% in range against ${sb.sum.in39to10}%.`}</Text>
        </>
      )}
    </VStack>
  );
}

function CompareFoods({data}: {data: Data}) {
  // Every food in the last 8 weeks, most-eaten first.
  const foods = useMemo(() => {
    const by = new Map<string, {label: string; n: number}>();
    for (const m of clean(data.meals)) for (const i of m.items ?? []) {
      const k = foodKey(i.name); if (!k) continue;
      const e = by.get(k) ?? {label: i.name.replace(/\([^)]*\d[^)]*\)/g, '').trim(), n: 0}; e.n++; by.set(k, e);
    }
    return [...by.entries()].sort((x, y) => y[1].n - x[1].n).map(([value, e]) => ({value, label: `${e.label} (${e.n})`, name: e.label}));
  }, [data.meals]);
  const [a, setA] = useState<string | null>(foods[0]?.value ?? null), [b, setB] = useState<string | null>(foods[1]?.value ?? null);
  if (foods.length < 2) return <Text color="secondary">Log at least two different foods, with sensor readings around them, to compare them.</Text>;
  const ms = clean(data.meals);
  const name = (k: string | null) => foods.find(f => f.value === k)?.name ?? '';
  const c = compareRises(rises(ms.filter(m => a && hasFood(m, a))), rises(ms.filter(m => b && hasFood(m, b))));
  return (
    <VStack gap={3}>
      <Grid columns={2} gap={2}>
        <Selector label="First food" value={a ?? undefined} options={foods} onChange={v => v && setA(v)} hasSearch />
        <Selector label="Second food" value={b ?? undefined} options={foods} onChange={v => v && setB(v)} hasSearch />
      </Grid>
      <RiseResult c={c} aLabel={name(a)} bLabel={name(b)} />
      <Text type="supporting">Each food gets the rise of the whole meal it was in.</Text>
    </VStack>
  );
}

function CompareWalk({data}: {data: Data}) {
  const scopes = [{value: 'all', label: 'All meals'}, {value: 'breakfast', label: 'Breakfasts'}, {value: 'lunch', label: 'Lunches'}, {value: 'dinner', label: 'Dinners'}];
  const [scope, setScope] = useState('dinner');
  const ms = clean(data.meals).filter(m => scope === 'all' || m.meal_type === scope);
  const c = compareRises(rises(ms.filter(m => m.walkedAfter)), rises(ms.filter(m => !m.walkedAfter)));
  return (
    <VStack gap={3}>
      <Selector label="Which meals" value={scope} options={scopes} onChange={v => v && setScope(v)} />
      <RiseResult c={c} aLabel="With a walk" bLabel="Without" />
      <Text type="supporting">A walk or workout within an hour after eating counts.</Text>
    </VStack>
  );
}

function CompareWeekdays({data}: {data: Data}) {
  const u = useUnits();
  const weekend = (t: number) => [0, 6].includes(new Date(t).getDay());
  const wd = summarise(data.series.filter(p => !weekend(p.t))), we = summarise(data.series.filter(p => weekend(p.t)));
  const ms = clean(data.meals);
  const c = compareRises(rises(ms.filter(m => !weekend(Date.parse(m.eaten_at)))), rises(ms.filter(m => weekend(Date.parse(m.eaten_at)))));
  return (
    <VStack gap={3}>
      {wd && we && (
        <Grid columns={2} gap={3}>
          <Stat label="Weekday average" value={u.g(wd.mean)} sub={`${wd.in39to10}% in range`} accent />
          <Stat label="Weekend average" value={u.g(we.mean)} sub={`${we.in39to10}% in range`} />
        </Grid>
      )}
      <RiseResult c={c} aLabel="Weekdays" bLabel="Weekends" />
    </VStack>
  );
}
