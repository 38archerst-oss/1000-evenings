import {useCallback, useEffect, useMemo, useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {Heading} from '@astryxdesign/core/Heading';
import {PageTitle} from '../components/PageTitle';
import {Text} from '@astryxdesign/core/Text';
import {Card} from '@astryxdesign/core/Card';
import {Button} from '@astryxdesign/core/Button';
import {HStack} from '@astryxdesign/core/HStack';
import {List, ListItem} from '@astryxdesign/core/List';
import {useTheme} from '@astryxdesign/core/theme';
import {ComposedChart, Line, ReferenceArea, ReferenceLine, ResponsiveContainer, XAxis, YAxis} from 'recharts';
import {supabase} from '../lib/supabase';
import {build, loadInsights, type Insights as Data, type MealInsight, type Period} from '../lib/insightsData';
import {fingerpricks, oneSource, type FingerCheck, type FingerSummary} from '../lib/glucoseMetrics';
import {Grid} from '@astryxdesign/core/Grid';
import {PREVIEW, sampleWeeks} from '../lib/previewData';
import {track} from '../lib/analytics';

type Report = {id?: number; week_start: string; summary: string; focus: string | null; created_at: string};

export function Insights({uid, refreshKey = 0, viewingOther = false, name}: {uid: string; refreshKey?: number; viewingOther?: boolean; name?: string}) {
  const [data, setData] = useState<Data | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      if (PREVIEW && !viewingOther) {
        const s = sampleWeeks();
        setData(build(oneSource(s.readings.filter(r => r.source !== 'fingerprick')), s.meals, s.workouts, s.activity, fingerpricks(s.readings)));
        setReport({week_start: '', created_at: new Date().toISOString(), focus: 'Try a 15-minute walk after two dinners this week, and see whether those evenings rise less.',
          summary: 'Your average glucose was 6.1 mmol/L, a little lower than the week before. Lunches with white rice rose most, about 3.4 mmol/L. On the three evenings you walked after dinner, the rise was about a third smaller.'});
        return;
      }
      const [d, {data: r}] = await Promise.all([
        loadInsights(uid),
        viewingOther ? Promise.resolve({data: null}) : supabase.from('weekly_reports').select('id, week_start, summary, focus, created_at, read_at').eq('user_id', uid).order('week_start', {ascending: false}).limit(1).maybeSingle(),
      ]);
      setData(d); setReport(r as Report | null);
      // The trial scoreboard counts reports that were opened. Only the first opening is kept.
      const rep = r as (Report & {read_at: string | null}) | null;
      if (rep?.id && !rep.read_at) supabase.rpc('mark_report_read', {report_id: rep.id}).then(() => {}, () => {});
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [uid, viewingOther]);
  useEffect(() => { load(); }, [load, refreshKey]);

  if (error) return <VStack gap={4}><PageTitle title="Insights" /><Text color="secondary">Insights could not load: {error}</Text></VStack>;
  if (!data) return <VStack gap={4}><PageTitle title="Insights" /><Text color="secondary">Working out your numbers…</Text></VStack>;

  const meals = showAll ? data.meals : data.meals.slice(0, 8);
  const sel = data.meals.find(m => m.id === selected) ?? null;
  const noGlucose = data.series.length === 0;

  return (
    <VStack gap={6}>
      <PageTitle title={viewingOther ? `${name}'s insights` : 'Insights'} />

      {report && !viewingOther && (
        <Card>
          <VStack gap={2}>
            <Heading level={2}>Your week</Heading>
            <Text>{report.summary}</Text>
            {report.focus && <Text weight="semibold">One idea for this week: {report.focus}</Text>}
            <Text size="sm" color="secondary">Written by AI from your numbers on {new Date(report.created_at).toLocaleDateString('en-AU', {day: 'numeric', month: 'long'})}. Wellness information only.</Text>
          </VStack>
        </Card>
      )}

      {noGlucose && (
        <Text color="secondary">Most of Insights needs sensor glucose. Connect Health Connect (with Dexcom sharing on) or import a Clarity file on the Me tab, and meals will start showing what they did.</Text>
      )}

      <WeekCompare thisWeek={data.thisWeek} lastWeek={data.lastWeek} />
      {!noGlucose && <DailyChart daily={data.daily} />}

      {sel && <MealDetail meal={sel} series={data.series} onClose={() => setSelected(null)} />}

      <VStack gap={2}>
        <Heading level={2}>Meals</Heading>
        {data.meals.length ? (
          <>
            <List edge="outset">
              {meals.map(m => (
                <ListItem key={m.id} isSelected={m.id === selected} onClick={() => { if (m.id !== selected) track('insights_meal_opened'); setSelected(m.id === selected ? null : m.id); }}
                  label={mealTitle(m)} description={mealLine(m)}
                  endContent={<Text hasTabularNumbers>{m.response && !m.overlapped ? `+${m.response.rise.toFixed(1)}` : '–'}</Text>} />
              ))}
            </List>
            {data.meals.length > 8 && <HStack><Button variant="ghost" label={showAll ? 'Show fewer' : `Show all ${data.meals.length}`} clickAction={() => setShowAll(!showAll)} /></HStack>}
            <Text size="sm" color="secondary">The number is the rise in mmol/L from before the meal to its peak. Tap a meal to see its curve.</Text>
          </>
        ) : <Text color="secondary">No meals logged in the last 4 weeks. Log one from the Log tab.</Text>}
      </VStack>

      <VStack gap={2}>
        <Heading level={2}>Foods, by how much they raised glucose</Heading>
        {data.foods.length ? (
          <List edge="outset">
            {data.foods.map(f => (
              <ListItem key={f.key} label={f.name} description={`${f.meals} meals, from +${f.minRise.toFixed(1)} to +${f.maxRise.toFixed(1)}`}
                endContent={<Text hasTabularNumbers>+{f.medianRise.toFixed(1)}</Text>} />
            ))}
          </List>
        ) : <Text color="secondary">A food appears here once it has been in at least 2 meals with full glucose data and no other meal within 2 hours.</Text>}
        {data.foods.length > 0 && <Text size="sm" color="secondary">Median rise in mmol/L. Each food gets the rise of the whole meal it was in, so side dishes share the main dish's number until they're eaten with different things.</Text>}
      </VStack>

      <WalkCompare meals={data.meals} />

      {data.fingerChecks.length > 0 && <SensorVsFinger checks={data.fingerChecks} gap={data.fingerGap} />}

      {data.workouts.length > 0 && (
        <VStack gap={2}>
          <Heading level={2}>Walks and workouts</Heading>
          <List edge="outset">
            {data.workouts.slice(0, 10).map(w => (
              <ListItem key={w.start_at} label={`${dayTime(w.start_at)} ${nice(w.workout_type)}`}
                description={w.response ? `${w.response.start} → ${w.response.atEnd} mmol/L during${w.response.hourAfter != null ? `, ${w.response.hourAfter} an hour later` : ''}` : 'No glucose readings for this one'}
                endContent={<Text hasTabularNumbers>{w.response ? `${w.response.change > 0 ? '+' : ''}${w.response.change.toFixed(1)}` : '–'}</Text>} />
            ))}
          </List>
        </VStack>
      )}

      <Text size="sm" color="secondary">These are patterns in your own numbers, for your own understanding. They are not a diagnosis, and they don't replace advice from your doctor or diabetes educator.</Text>
    </VStack>
  );
}

/** How the sensor compares with finger-pricks taken at the same time, over these 4 weeks. */
function SensorVsFinger({checks, gap}: {checks: FingerCheck[]; gap: FingerSummary | null}) {
  if (!gap) return null;
  const lean = Math.abs(gap.meanDiff) < 0.3 ? 'reads about the same as your finger-pricks on average'
    : `reads on average ${Math.abs(gap.meanDiff).toFixed(1)} mmol/L ${gap.meanDiff > 0 ? 'higher' : 'lower'} than your finger-pricks`;
  return (
    <VStack gap={2}>
      <Heading level={2}>Sensor and finger-prick</Heading>
      <Grid columns={2} gap={3}>
        <Card padding={3}>
          <VStack gap={0.5}>
            <Text type="supporting">Usual gap</Text>
            <Text type="code" size="2xl">{gap.meanAbsDiff.toFixed(1)}</Text>
            <Text type="supporting">mmol/L, about {gap.meanAbsPct}%</Text>
          </VStack>
        </Card>
        <Card padding={3}>
          <VStack gap={0.5}>
            <Text type="supporting">Compared</Text>
            <Text type="code" size="2xl">{gap.count}</Text>
            <Text type="supporting">finger-prick{gap.count === 1 ? '' : 's'}</Text>
          </VStack>
        </Card>
      </Grid>
      <Text color="secondary">Your sensor {lean}.</Text>
      <List edge="outset">
        {checks.slice(0, 6).map(c => (
          <ListItem key={c.t} label={dayTime(new Date(c.t).toISOString())} description={`Finger-prick ${c.finger.toFixed(1)}, sensor ${c.sensor.toFixed(1)}`}
            endContent={<Text type="code">{c.diff > 0 ? '+' : ''}{c.diff.toFixed(1)}</Text>} />
        ))}
      </List>
      <Text size="sm" color="secondary">The number is the sensor minus the finger-prick. Sensors follow your blood by 5 to 15 minutes, so some gap is normal and it is biggest when glucose is moving fast.</Text>
    </VStack>
  );
}

function WeekCompare({thisWeek, lastWeek}: {thisWeek: Period; lastWeek: Period}) {
  const vs = (a: number | null | undefined, b: number | null | undefined, unit: string, digits = 1) =>
    a == null ? '–' : b == null ? `${a.toFixed(digits)}${unit}` : `${a.toFixed(digits)}${unit} (${a - b >= 0 ? '+' : ''}${(a - b).toFixed(digits)})`;
  return (
    <VStack gap={2}>
      <Heading level={2}>Last 7 days</Heading>
      <List edge="outset">
        <ListItem label="Average glucose" endContent={<Text hasTabularNumbers>{vs(thisWeek.glucose?.mean, lastWeek.glucose?.mean, ' mmol/L')}</Text>} />
        <ListItem label="Time at 3.9–10 mmol/L" endContent={<Text hasTabularNumbers>{vs(thisWeek.glucose?.in39to10, lastWeek.glucose?.in39to10, '%', 0)}</Text>} />
        <ListItem label="Steps a day" endContent={<Text hasTabularNumbers>{thisWeek.steps == null ? '–' : thisWeek.steps.toLocaleString('en-AU')}{thisWeek.steps != null && lastWeek.steps != null ? ` (${thisWeek.steps - lastWeek.steps >= 0 ? '+' : ''}${(thisWeek.steps - lastWeek.steps).toLocaleString('en-AU')})` : ''}</Text>} />
        <ListItem label="Sleep a night" endContent={<Text hasTabularNumbers>{thisWeek.sleepMinutes ? hm(thisWeek.sleepMinutes) : '–'}</Text>} />
      </List>
      <Text size="sm" color="secondary">In brackets: the change from the 7 days before.</Text>
    </VStack>
  );
}

function DailyChart({daily}: {daily: Data['daily']}) {
  const {token} = useTheme();
  const muted = token('--color-text-secondary');
  const rows = daily.map(d => ({...d, label: new Date(d.day + 'T12:00:00').toLocaleDateString('en-AU', {day: 'numeric'})}));
  return (
    <VStack gap={2}>
      <Heading level={2}>Daily average glucose, last 14 days</Heading>
      <ResponsiveContainer width="100%" height={150}>
        <ComposedChart data={rows} margin={{top: 4, right: 4, bottom: 0, left: -24}}>
          <XAxis dataKey="label" tickLine={false} axisLine={false} stroke={muted} tick={{fill: muted, fontSize: 11}} interval={1} />
          <YAxis domain={['dataMin - 0.5', 'dataMax + 0.5']} tickLine={false} axisLine={false} stroke={muted} tick={{fill: muted, fontSize: 11}}
            tickFormatter={v => Number(v).toFixed(1)} tickCount={4} />
          <Line dataKey="mean" stroke={token('--color-text-primary')} strokeWidth={2} dot={{r: 3}} connectNulls={false} isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </VStack>
  );
}

function MealDetail({meal, series, onClose}: {meal: MealInsight; series: Data['series']; onClose: () => void}) {
  const {token} = useTheme();
  const t0 = Date.parse(meal.eaten_at);
  const pts = useMemo(() => series.filter(p => p.t >= t0 - 30 * 60e3 && p.t <= t0 + 180 * 60e3).map(p => ({m: Math.round((p.t - t0) / 60e3), mmol: p.mmol})), [series, t0]);
  const r = meal.response;
  const muted = token('--color-text-secondary');
  return (
    <Card>
      <VStack gap={3}>
        <VStack gap={0.5}>
          <Heading level={2}>{mealTitle(meal)}</Heading>
          <Text color="secondary">{(meal.items ?? []).map(i => i.name).join(', ')}{meal.carbs_g != null ? `, about ${Math.round(meal.carbs_g)} g carbs` : ''}</Text>
        </VStack>
        {pts.length > 3 ? (
          <ResponsiveContainer width="100%" height={170}>
            <ComposedChart data={pts} margin={{top: 4, right: 4, bottom: 0, left: -24}}>
              <ReferenceArea y1={3.9} y2={10} fill={token('--color-accent-muted')} fillOpacity={0.6} stroke="none" ifOverflow="hidden" />
              {r && <ReferenceLine y={r.start} stroke={muted} strokeDasharray="3 3" />}
              <ReferenceLine x={0} stroke={token('--color-warning')} strokeDasharray="3 3" />
              <XAxis dataKey="m" type="number" domain={[-30, 180]} ticks={[0, 60, 120, 180]} tickFormatter={m => (m === 0 ? 'meal' : `${m / 60} h`)}
                tickLine={false} axisLine={false} stroke={muted} tick={{fill: muted, fontSize: 11}} />
              <YAxis domain={[2, 'dataMax + 1']} tickLine={false} axisLine={false} stroke={muted} tick={{fill: muted, fontSize: 11}} allowDecimals={false} />
              <Line dataKey="mmol" dot={false} stroke={token('--color-text-primary')} strokeWidth={2} isAnimationActive={false} />
            </ComposedChart>
          </ResponsiveContainer>
        ) : <Text color="secondary">No glucose readings around this meal.</Text>}
        {r ? (
          <List edge="outset">
            <ListItem label="Before the meal" endContent={<Text hasTabularNumbers>{r.start.toFixed(1)} mmol/L</Text>} />
            <ListItem label="Rise to the peak" endContent={<Text hasTabularNumbers>+{r.rise.toFixed(1)} mmol/L</Text>} />
            <ListItem label="Peak" endContent={<Text hasTabularNumbers>{r.minutesToPeak} min after eating</Text>} />
            <ListItem label="Back near the start" endContent={<Text hasTabularNumbers>{r.minutesToReturn != null ? `after ${r.minutesToReturn} min` : 'not within 3 hours'}</Text>} />
          </List>
        ) : <Text color="secondary">Not enough glucose readings in the 30 minutes before and 3 hours after to work out this meal's numbers.</Text>}
        {meal.overlapped && <Text color="secondary">Another meal came within 2 hours, so this curve mixes both meals. It isn't counted in the food ranking.</Text>}
        {meal.walkedAfter && <Text color="secondary">You walked or exercised within an hour after this meal.</Text>}
        <HStack><Button variant="ghost" label="Close" clickAction={onClose} /></HStack>
      </VStack>
    </Card>
  );
}

function WalkCompare({meals}: {meals: MealInsight[]}) {
  const clean = meals.filter(m => m.response && !m.overlapped);
  const walked = clean.filter(m => m.walkedAfter), sat = clean.filter(m => !m.walkedAfter);
  if (walked.length < 2 || sat.length < 2) return null;
  const med = (xs: MealInsight[]) => { const s = xs.map(m => m.response!.rise).sort((a, b) => a - b); const k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
  return (
    <VStack gap={2}>
      <Heading level={2}>Moving after meals</Heading>
      <List edge="outset">
        <ListItem label="With a walk or workout within an hour" description={`${walked.length} meals`} endContent={<Text hasTabularNumbers>+{med(walked).toFixed(1)}</Text>} />
        <ListItem label="Without" description={`${sat.length} meals`} endContent={<Text hasTabularNumbers>+{med(sat).toFixed(1)}</Text>} />
      </List>
      <Text size="sm" color="secondary">Median rise in mmol/L. Different meals are mixed together here, so treat it as a hint and compare the same meal with and without a walk.</Text>
    </VStack>
  );
}

const nice = (t: string) => t.replace(/([A-Z])/g, ' $1').toLowerCase().replace(/^./, c => c.toUpperCase());
const hm = (m: number) => `${Math.floor(m / 60)} h ${m % 60} min`;
const dayTime = (iso: string) => new Date(iso).toLocaleString('en-AU', {weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit'});
const mealTitle = (m: MealInsight) => `${dayTime(m.eaten_at)} ${m.meal_type ? nice(m.meal_type) : 'Meal'}`;
function mealLine(m: MealInsight) {
  const foods = (m.items ?? []).map(i => i.name).join(', ');
  if (!m.response) return `${foods}. Not enough glucose data`;
  if (m.overlapped) return `${foods}. Mixed with the next meal`;
  return `${foods}. Peak at ${m.response.minutesToPeak} min`;
}
