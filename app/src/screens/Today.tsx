import {useCallback, useEffect, useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Card} from '@astryxdesign/core/Card';
import {List, ListItem} from '@astryxdesign/core/List';
import {useTheme} from '@astryxdesign/core/theme';
import {ComposedChart, Line, ReferenceArea, ReferenceLine, ResponsiveContainer, XAxis, YAxis} from 'recharts';
import {supabase} from '../lib/supabase';
import {localDay} from '../lib/healthSync';
import {PREVIEW, sampleDay, sampleMeals, sampleReadings, sampleWorkouts} from '../lib/previewData';

type Reading = {measured_at: string; mmol: number; source: string};
type Day = {day: string; steps: number | null; active_kcal: number | null; resting_hr: number | null; sleep_minutes: number | null};
type Meal = {id: string; eaten_at: string; meal_type: string | null; items: {name: string}[]; carbs_g: number | null};
type Workout = {start_at: string; end_at: string; workout_type: string; avg_hr: number | null; active_kcal: number | null};

// The range Dexcom shows by default. Shown as a calm band, never as a judgement.
const RANGE = {low: 3.9, high: 10};
const SOURCE_ORDER = ['dexcom_api', 'health_connect', 'clarity_csv'];

export function Today({name, uid, refreshKey = 0, viewingOther = false}: {name: string; uid: string; refreshKey?: number; viewingOther?: boolean}) {
  const [readings, setReadings] = useState<Reading[] | null>(null);
  const [today, setToday] = useState<Day | null>(null);
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [meals, setMeals] = useState<Meal[]>([]);

  const load = useCallback(async () => {
    if (PREVIEW && !viewingOther) { const r = sampleReadings(); setReadings(r); setToday(sampleDay); setWorkouts(sampleWorkouts); setMeals(sampleMeals(r)); return; }
    // Dexcom data arrives hours late, so show the latest 24 hours that have readings.
    const {data: last} = await supabase.from('glucose_readings').select('measured_at').eq('user_id', uid)
      .order('measured_at', {ascending: false}).limit(1).maybeSingle();
    if (last) {
      const end = new Date(last.measured_at);
      const {data} = await supabase.from('glucose_readings').select('measured_at, mmol, source').eq('user_id', uid)
        .gte('measured_at', new Date(end.getTime() - 24 * 3600e3).toISOString()).lte('measured_at', end.toISOString())
        .order('measured_at').limit(2000);
      setReadings(oneSource((data as Reading[]) ?? []));
    } else setReadings([]);
    // Meals for the chart window (or today when there is no glucose yet).
    const windowEnd = last ? new Date(last.measured_at) : new Date();
    const windowStart = last ? new Date(windowEnd.getTime() - 24 * 3600e3) : (() => { const m = new Date(); m.setHours(0, 0, 0, 0); return m; })();
    const {data: ms} = await supabase.from('meals').select('id, eaten_at, meal_type, items, carbs_g').eq('user_id', uid)
      .gte('eaten_at', windowStart.toISOString()).lte('eaten_at', new Date(Math.max(windowEnd.getTime(), Date.now())).toISOString()).order('eaten_at');
    setMeals((ms as Meal[]) ?? []);
    // A day can have rows from Health Connect and from a Google Fit import; Health Connect wins, imports fill gaps.
    const {data: d} = await supabase.from('activity_daily').select('day, source, steps, active_kcal, resting_hr, sleep_minutes')
      .eq('user_id', uid).eq('day', localDay(new Date()));
    setToday(mergeDay((d as (Day & {source: string})[]) ?? []));
    const midnight = new Date(); midnight.setHours(0, 0, 0, 0);
    const {data: w} = await supabase.from('workouts').select('start_at, end_at, workout_type, avg_hr, active_kcal')
      .eq('user_id', uid).gte('start_at', midnight.toISOString()).order('start_at');
    setWorkouts((w as Workout[]) ?? []);
  }, [uid, viewingOther]);
  useEffect(() => { load(); }, [load, refreshKey]);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <VStack gap={6}>
      <VStack gap={1}>
        <Heading level={1}>{viewingOther ? `${name}'s day` : `${greeting}, ${name}`}</Heading>
        <Text color="secondary">{new Date().toLocaleDateString('en-AU', {weekday: 'long', day: 'numeric', month: 'long'})}</Text>
      </VStack>

      <GlucoseCard readings={readings} meals={meals} />

      {meals.length > 0 && (
        <VStack gap={2}>
          <Heading level={2}>Meals</Heading>
          <List edge="outset">
            {meals.map(m => (
              <ListItem key={m.id} label={`${time(m.eaten_at)} ${m.meal_type ? m.meal_type.charAt(0).toUpperCase() + m.meal_type.slice(1) : 'Meal'}`}
                description={(m.items ?? []).map(i => i.name).join(', ')}
                endContent={<Text hasTabularNumbers>{m.carbs_g != null ? `${Math.round(m.carbs_g)} g carbs` : ''}</Text>} />
            ))}
          </List>
        </VStack>
      )}

      <VStack gap={2}>
        <Heading level={2}>Today's activity</Heading>
        {today || workouts.length ? (
          <List edge="outset">
            <ListItem label="Steps" endContent={<Text hasTabularNumbers>{fmt(today?.steps)}</Text>} />
            <ListItem label="Sleep last night" endContent={<Text hasTabularNumbers>{today?.sleep_minutes ? hoursMins(today.sleep_minutes) : '–'}</Text>} />
            <ListItem label="Resting heart rate" endContent={<Text hasTabularNumbers>{today?.resting_hr ? `${today.resting_hr} bpm` : '–'}</Text>} />
            <ListItem label="Active calories" endContent={<Text hasTabularNumbers>{today?.active_kcal != null ? `${fmt(today.active_kcal)} kcal` : '–'}</Text>} />
            {workouts.map(w => (
              <ListItem key={w.start_at} label={workoutName(w.workout_type)}
                description={`${time(w.start_at)}, ${Math.round((+new Date(w.end_at) - +new Date(w.start_at)) / 60000)} min${w.avg_hr ? `, average ${w.avg_hr} bpm` : ''}`} />
            ))}
          </List>
        ) : (
          <Text color="secondary">Nothing yet today. Connect Health Connect on the Me tab to bring in steps, sleep and workouts from your watch and phone.</Text>
        )}
      </VStack>
    </VStack>
  );
}

function GlucoseCard({readings, meals}: {readings: Reading[] | null; meals: Meal[]}) {
  const {token} = useTheme();
  if (readings === null) return <Card><Text color="secondary">Loading glucose…</Text></Card>;
  if (!readings.length) {
    return (
      <Card>
        <VStack gap={1}>
          <Heading level={2}>Glucose</Heading>
          <Text color="secondary">No readings yet. Connect Dexcom or Health Connect on the Me tab, or import a Clarity file.</Text>
        </VStack>
      </Card>
    );
  }
  const last = readings[readings.length - 1];
  const avg = readings.reduce((a, r) => a + r.mmol, 0) / readings.length;
  const inRange = readings.filter(r => r.mmol >= RANGE.low && r.mmol <= RANGE.high).length / readings.length;
  const data = readings.map(r => ({t: +new Date(r.measured_at), mmol: r.mmol}));
  const yMax = Math.max(12, Math.ceil(Math.max(...readings.map(r => r.mmol)) + 1));
  const ageH = (Date.now() - data[data.length - 1].t) / 3600e3;
  const muted = token('--color-text-secondary');

  return (
    <Card>
      <VStack gap={3}>
        <VStack gap={0.5}>
          <Heading level={2}>Glucose</Heading>
          <Text color="secondary">
            Latest {last.mmol.toFixed(1)} mmol/L at {time(last.measured_at)}{ageH >= 1 ? ` (${Math.round(ageH)} h ago)` : ''}
          </Text>
        </VStack>
        <ResponsiveContainer width="100%" height={180}>
          <ComposedChart data={data} margin={{top: 4, right: 4, bottom: 0, left: -24}}>
            <ReferenceArea y1={RANGE.low} y2={RANGE.high} fill={token('--color-accent-muted')} fillOpacity={0.6} stroke="none" ifOverflow="hidden" />
            {meals.map(m => (
              <ReferenceLine key={m.id} x={+new Date(m.eaten_at)} stroke={token('--color-warning')} strokeDasharray="3 3" ifOverflow="hidden"
                label={{value: '●', position: 'top', fill: token('--color-warning'), fontSize: 10}} />
            ))}
            <XAxis dataKey="t" type="number" scale="time" domain={['dataMin', 'dataMax']} tickCount={5}
              tickFormatter={t => new Date(t).toLocaleTimeString('en-AU', {hour: 'numeric'})}
              stroke={muted} tick={{fill: muted, fontSize: 12}} tickLine={false} axisLine={false} />
            <YAxis domain={[2, yMax]} ticks={[4, 7, 10, yMax]} stroke={muted} tick={{fill: muted, fontSize: 12}} tickLine={false} axisLine={false} />
            <Line dataKey="mmol" dot={false} stroke={token('--color-text-primary')} strokeWidth={2} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
        <List edge="outset">
          <ListItem label="Average, these 24 hours" endContent={<Text hasTabularNumbers>{avg.toFixed(1)} mmol/L</Text>} />
          <ListItem label={`Time at ${RANGE.low}–${RANGE.high} mmol/L`} endContent={<Text hasTabularNumbers>{Math.round(inRange * 100)}%</Text>} />
        </List>
        <Text size="sm" color="secondary">Dexcom data arrives a few hours late. Your Dexcom app stays in charge of alarms.</Text>
      </VStack>
    </Card>
  );
}

function mergeDay(rows: (Day & {source: string})[]): Day | null {
  if (!rows.length) return null;
  const sorted = [...rows].sort((a, b) => (a.source === 'health_connect' ? -1 : 0) - (b.source === 'health_connect' ? -1 : 0));
  const pick = <K extends keyof Day>(k: K) => sorted.find(r => r[k] != null)?.[k] ?? null;
  return {day: rows[0].day, steps: pick('steps') as number | null, active_kcal: pick('active_kcal') as number | null,
    resting_hr: pick('resting_hr') as number | null, sleep_minutes: pick('sleep_minutes') as number | null};
}

/** When readings come from more than one route, show the most complete one so the curve isn't doubled. */
function oneSource(rows: Reading[]): Reading[] {
  const counts = new Map<string, number>();
  rows.forEach(r => counts.set(r.source, (counts.get(r.source) ?? 0) + 1));
  const best = [...counts.entries()].sort((a, b) => b[1] - a[1] || SOURCE_ORDER.indexOf(a[0]) - SOURCE_ORDER.indexOf(b[0]))[0]?.[0];
  return rows.filter(r => r.source === best);
}
const fmt = (n: number | null | undefined) => (n == null ? '–' : n.toLocaleString('en-AU'));
const hoursMins = (m: number) => `${Math.floor(m / 60)} h ${m % 60} min`;
const time = (iso: string) => new Date(iso).toLocaleTimeString('en-AU', {hour: 'numeric', minute: '2-digit'});
const workoutName = (t: string) => t.replace(/([A-Z])/g, ' $1').replace(/^./, c => c.toUpperCase()).toLowerCase().replace(/^./, c => c.toUpperCase());
