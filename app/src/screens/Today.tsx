import {useCallback, useEffect, useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {Heading} from '@astryxdesign/core/Heading';
import {PageTitle} from '../components/PageTitle';
import {Text} from '@astryxdesign/core/Text';
import {Card} from '@astryxdesign/core/Card';
import {List, ListItem} from '@astryxdesign/core/List';
import {HStack} from '@astryxdesign/core/HStack';
import {Grid} from '@astryxdesign/core/Grid';
import {DayDial, FingerMark, Petal, RANGE} from '../components/DayDial';
import {SetupChecklist} from '../components/SetupChecklist';
import {compareFingerpricks, fingerpricks, mealResponse, oneSource, type FingerCheck, type MealResponse, type Point} from '../lib/glucoseMetrics';
import {supabase} from '../lib/supabase';
import {useUnits} from '../lib/units';
import {localDay} from '../lib/healthSync';
import {PREVIEW, sampleDay, sampleMeals, sampleReadings, sampleWorkouts} from '../lib/previewData';
import {dailyInsight, type DailyInsight} from '../lib/dailyInsight';
import {mealHistory} from '../lib/repeatMeals';
import {EveningsPath} from '../components/EveningsPath';

type Reading = {measured_at: string; mmol: number; source: string};
type Day = {day: string; steps: number | null; active_kcal: number | null; resting_hr: number | null; sleep_minutes: number | null};
type Meal = {id: string; eaten_at: string; meal_type: string | null; items: {name: string}[]; carbs_g: number | null};
type Workout = {start_at: string; end_at: string; workout_type: string; avg_hr: number | null; active_kcal: number | null};

export function Today({name, uid, refreshKey = 0, viewingOther = false, onGo}: {name: string; uid: string; refreshKey?: number; viewingOther?: boolean; onGo?: (tab: 'log' | 'me', panel?: 'meal' | 'reading') => void}) {
  const u = useUnits();
  const [readings, setReadings] = useState<Reading[] | null>(null);
  const [today, setToday] = useState<Day | null>(null);
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [meals, setMeals] = useState<Meal[]>([]);
  const [insight, setInsight] = useState<DailyInsight | null>(null);
  useEffect(() => {
    if (viewingOther) { setInsight(null); return; }
    mealHistory(uid, refreshKey > 0).then(d => setInsight(dailyInsight(d, u)), () => setInsight(null));
  }, [uid, viewingOther, refreshKey]); // eslint-disable-line react-hooks/exhaustive-deps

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
      setReadings((data as Reading[]) ?? []);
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

  // The sensor (CGM) makes the curve; finger-pricks stay separate so the two can be compared.
  const series: Point[] = oneSource(readings ?? []);
  const cgm = (readings ?? []).some(r => r.source !== 'fingerprick') ? series : []; // oneSource falls back to finger-pricks when they are all there is
  const fingers = fingerpricks(readings ?? []);
  const checks = compareFingerpricks(cgm, fingers);
  const responses = new Map(meals.map(m => [m.id, cgm.length ? mealResponse(cgm, Date.parse(m.eaten_at)) : null]));

  return (
    <VStack gap={6}>
      <PageTitle title={viewingOther ? `${name}'s day` : new Date().toLocaleDateString('en-AU', {weekday: 'long'})}
        subtitle={viewingOther ? 'Read only' : new Date().toLocaleDateString('en-AU', {day: 'numeric', month: 'long'})} />

      {!viewingOther && onGo && <SetupChecklist uid={uid} onGo={onGo} refreshKey={refreshKey} />}

      <GlucoseDial readings={readings} series={cgm} fingers={fingers} meals={meals} responses={responses} />

      {!viewingOther && <EveningsPath uid={uid} refreshKey={refreshKey} />}

      {insight && (
        <Card padding={4}>
          <VStack gap={1}>
            <Text weight="semibold">{insight.title}</Text>
            <Text>{insight.text}</Text>
            {insight.kind !== 'tip' && <Text type="supporting">From your own numbers.</Text>}
          </VStack>
        </Card>
      )}

      {fingers.length > 0 && <FingerChecks fingers={fingers} checks={checks} hasSensor={cgm.length > 0} />}

      {meals.length > 0 && (
        <VStack gap={3}>
          <Heading level={2}>Meals</Heading>
          {meals.map(m => {
            const r = responses.get(m.id);
            const high = !!r && r.peak > RANGE.high;
            return (
              <Card key={m.id} padding={3}>
                <HStack gap={3} vAlign="center">
                  <Petal />
                  <VStack gap={0.5} style={{flex: 1, minWidth: 0}}>
                    <Text weight="semibold">{mealName(m.meal_type)}, {time(m.eaten_at)}</Text>
                    <Text color="secondary">{(m.items ?? []).map(i => i.name).join(', ') || 'No items saved'}</Text>
                  </VStack>
                  {r ? (
                    <VStack gap={0} hAlign="end">
                      <Text type="code" size="lg" color={high ? undefined : 'primary'} style={high ? {color: 'var(--color-text-error)'} : undefined}>{u.d(r.rise)}</Text>
                      <Text type="supporting">rise</Text>
                    </VStack>
                  ) : m.carbs_g != null && <Text color="secondary" hasTabularNumbers>{Math.round(m.carbs_g)} g carbs</Text>}
                </HStack>
              </Card>
            );
          })}
          <Text type="supporting">Rise is {u.unit} from before the meal to its peak, over the next 3 hours.</Text>
        </VStack>
      )}

      <VStack gap={2}>
        <Heading level={2}>Today's activity</Heading>
        {today || workouts.length ? (
          <List edge="outset">
            <ListItem label="Steps" endContent={<Text type="code">{fmt(today?.steps)}</Text>} />
            <ListItem label="Sleep last night" endContent={<Text type="code">{today?.sleep_minutes ? hoursMins(today.sleep_minutes) : '–'}</Text>} />
            <ListItem label="Resting heart rate" endContent={<Text type="code">{today?.resting_hr ? `${today.resting_hr} bpm` : '–'}</Text>} />
            <ListItem label="Active calories" endContent={<Text type="code">{today?.active_kcal != null ? `${fmt(today.active_kcal)} kcal` : '–'}</Text>} />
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

function GlucoseDial({readings, series, fingers, meals, responses}: {readings: Reading[] | null; series: Point[]; fingers: Point[]; meals: Meal[]; responses: Map<string, MealResponse | null>}) {
  const u = useUnits();
  if (readings === null) return <Card><Text color="secondary">Loading glucose…</Text></Card>;
  if (!series.length && !fingers.length) {
    return (
      <Card>
        <VStack gap={1}>
          <Heading level={2}>Glucose</Heading>
          <Text color="secondary">No readings yet. Connect Health Connect on the Me tab, add a finger-prick on Log, or import a Clarity file.</Text>
        </VStack>
      </Card>
    );
  }
  // With no sensor, the dial shows the finger-pricks alone and the centre shows the latest one.
  const sensor = series.length > 0;
  const last = sensor ? series[series.length - 1] : fingers[fingers.length - 1];
  const avg = sensor ? series.reduce((a, p) => a + p.mmol, 0) / series.length : 0;
  const inRange = sensor ? series.filter(p => p.mmol >= RANGE.low && p.mmol <= RANGE.high).length / series.length : 0;
  const vMax = Math.max(14, Math.ceil(Math.max(...series.map(p => p.mmol), ...fingers.map(p => p.mmol)) + 1));
  const ageH = (Date.now() - last.t) / 3600e3;
  const note = (sensor ? '' : 'finger-prick, ') + (ageH >= 1 ? `${Math.round(ageH)} h ago` : `at ${time(new Date(last.t).toISOString())}`);
  const dialMeals = meals.map(m => ({t: Date.parse(m.eaten_at), high: (responses.get(m.id)?.peak ?? 0) > RANGE.high}));
  const label = `Glucose for the last 24 hours on a clock face. Latest ${u.g(last.mmol)} ${u.unit}, ${note}. ` +
    (sensor ? `${Math.round(inRange * 100)}% of the time at ${u.band} ${u.unit}. ` : '') + `${meals.length} meals and ${fingers.length} finger-pricks marked.`;

  return (
    <VStack gap={4}>
      <VStack gap={2}>
        <DayDial series={series} meals={dialMeals} fingers={fingers} vMax={vMax} label={label}
          centre={{value: u.g(last.mmol), unit: u.unit, note}} />
        <HStack gap={4} justify="center" wrap="wrap">
          <Legend swatch={<svg width="18" height="6" aria-hidden="true"><line x1="1" y1="3" x2="17" y2="3" stroke="var(--color-text-primary)" strokeWidth="3" strokeLinecap="round" /></svg>} text="Sensor" />
          <Legend swatch={<Petal size={18} />} text="Meal" />
          {fingers.length > 0 && <Legend swatch={<FingerMark />} text="Finger-prick" />}
          <Legend swatch={<svg width="18" height="6" aria-hidden="true"><line x1="1" y1="3" x2="17" y2="3" stroke="var(--color-error)" strokeWidth="3" strokeLinecap="round" /></svg>} text={`Above ${u.g(RANGE.high).replace('.0', '')}`} />
        </HStack>
        <Text type="supporting" justify="center">Midnight at the top. Further out means higher; the band is {u.band} {u.unit}.</Text>
      </VStack>
      {sensor && <Grid columns={2} gap={3}>
        <Card padding={3}>
          <VStack gap={0.5}>
            <Text type="supporting">In range</Text>
            <Text type="code" size="2xl" color="accent">{Math.round(inRange * 100)}%</Text>
            <Text type="supporting">of these 24 hours</Text>
          </VStack>
        </Card>
        <Card padding={3}>
          <VStack gap={0.5}>
            <Text type="supporting">Average</Text>
            <Text type="code" size="2xl">{u.g(avg)}</Text>
            <Text type="supporting">{u.unit}</Text>
          </VStack>
        </Card>
      </Grid>}
      <Text type="supporting">Dexcom data arrives a few hours late. Your Dexcom app stays in charge of alarms.</Text>
    </VStack>
  );
}

/** Each finger-prick next to what the sensor read at that moment, so the difference between the two is easy to see. */
function FingerChecks({fingers, checks, hasSensor}: {fingers: Point[]; checks: FingerCheck[]; hasSensor: boolean}) {
  const u = useUnits();
  const byT = new Map(checks.map(c => [c.t, c]));
  const gap = (c: FingerCheck) => Math.abs(c.diff) < 0.3 ? 'about the same' : `${u.d(c.diff).slice(1)} ${c.diff > 0 ? 'higher' : 'lower'}`;
  const when = (t: number) => (new Date(t).toDateString() === new Date().toDateString() ? '' : 'Yesterday, ') + time(new Date(t).toISOString());
  return (
    <VStack gap={2}>
      <Heading level={2}>Finger-pricks</Heading>
      <List edge="outset">
        {[...fingers].reverse().map(p => {
          const c = byT.get(p.t);
          return (
            <ListItem key={p.t} startContent={<FingerMark size={20} />} label={when(p.t)}
              description={c ? `Sensor ${u.g(c.sensor)}, ${gap(c)}` : hasSensor ? 'No sensor reading close by' : 'No sensor worn'}
              endContent={<Text type="code" size="lg">{u.g(p.mmol)}</Text>} />
          );
        })}
      </List>
      {checks.length > 0 && (
        <Text type="supporting">
          A sensor reads the fluid under your skin, which follows your blood by about 5 to 15 minutes, so the two rarely match
          exactly. The gap is biggest when glucose is rising or falling fast, such as after a meal. If they disagree a lot, or
          how you feel doesn't match the sensor, Dexcom's advice is to use your meter.
        </Text>
      )}
    </VStack>
  );
}

function Legend({swatch, text}: {swatch: React.ReactNode; text: string}) {
  return <HStack gap={1.5} vAlign="center">{swatch}<Text type="supporting">{text}</Text></HStack>;
}

function mergeDay(rows: (Day & {source: string})[]): Day | null {
  if (!rows.length) return null;
  const sorted = [...rows].sort((a, b) => (a.source === 'health_connect' ? -1 : 0) - (b.source === 'health_connect' ? -1 : 0));
  const pick = <K extends keyof Day>(k: K) => sorted.find(r => r[k] != null)?.[k] ?? null;
  return {day: rows[0].day, steps: pick('steps') as number | null, active_kcal: pick('active_kcal') as number | null,
    resting_hr: pick('resting_hr') as number | null, sleep_minutes: pick('sleep_minutes') as number | null};
}

const fmt = (n: number | null | undefined) => (n == null ? '–' : n.toLocaleString('en-AU'));
const hoursMins = (m: number) => `${Math.floor(m / 60)} h ${m % 60} min`;
const time = (iso: string) => new Date(iso).toLocaleTimeString('en-AU', {hour: 'numeric', minute: '2-digit'});
const mealName = (t: string | null) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : 'Meal');
const workoutName = (t: string) => t.replace(/([A-Z])/g, ' $1').replace(/^./, c => c.toUpperCase()).toLowerCase().replace(/^./, c => c.toUpperCase());
