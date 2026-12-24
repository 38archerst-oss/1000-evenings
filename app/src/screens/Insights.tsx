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
import {toUnit, useUnits} from '../lib/units';
import {FingerMark, Petal} from '../components/DayDial';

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

  const u = useUnits();
  if (error) return <VStack gap={4}><PageTitle title="Insights" /><Text color="secondary">Insights could not load: {error}</Text></VStack>;
  if (!data) return <VStack gap={4}><PageTitle title="Insights" /><Text color="secondary">Working out your numbers…</Text></VStack>;

  const meals = showAll ? data.meals : data.meals.slice(0, 6);
  const sel = data.meals.find(m => m.id === selected) ?? null;
  const noGlucose = data.series.length === 0;

  return (
    <VStack gap={6}>
      <PageTitle title={viewingOther ? `${name}'s insights` : 'Insights'} subtitle="The last 4 weeks" />

      {report && !viewingOther && (
        <Card padding={4}>
          <VStack gap={2}>
            <Heading level={2}>Your week</Heading>
            <Text>{report.summary}</Text>
            {report.focus && <Text weight="semibold">Idea for this week: {report.focus}</Text>}
            <Text type="supporting">AI summary of your numbers, {new Date(report.created_at).toLocaleDateString('en-AU', {day: 'numeric', month: 'long'})}.</Text>
          </VStack>
        </Card>
      )}

      {noGlucose && <Text color="secondary">Meals show what they did once sensor readings arrive. Set it up on the Me tab.</Text>}

      <WeekCompare thisWeek={data.thisWeek} lastWeek={data.lastWeek} />
      {!noGlucose && <DailyChart daily={data.daily} />}

      {sel && <MealDetail meal={sel} series={data.series} onClose={() => setSelected(null)} />}

      <VStack gap={2}>
        <Heading level={2}>Meals</Heading>
        {data.meals.length ? (
          <>
            <List edge="outset">
              {meals.map(m => (
                <ListItem key={m.id} isSelected={m.id === selected} startContent={<Petal size={22} />}
                  onClick={() => { if (m.id !== selected) track('insights_meal_opened'); setSelected(m.id === selected ? null : m.id); }}
                  label={mealTitle(m)} description={mealLine(m)}
                  endContent={<Text type="code" size="lg">{m.response && !m.overlapped ? u.d(m.response.rise) : '–'}</Text>} />
              ))}
            </List>
            {data.meals.length > 6 && <HStack><Button variant="ghost" label={showAll ? 'Show fewer' : `Show all ${data.meals.length}`} clickAction={() => setShowAll(!showAll)} /></HStack>}
            <Text type="supporting">Rise in {u.unit}. Tap a meal to see its curve.</Text>
          </>
        ) : <Text color="secondary">No meals in the last 4 weeks yet.</Text>}
      </VStack>

      {data.foods.length > 0 && (
        <VStack gap={2}>
          <Heading level={2}>Foods that raised you most</Heading>
          <List edge="outset">
            {data.foods.map(f => (
              <ListItem key={f.key} label={f.name} description={`${f.meals} meals`} endContent={<Text type="code" size="lg">{u.d(f.medianRise)}</Text>} />
            ))}
          </List>
          <Text type="supporting">Typical rise in {u.unit} of the meals each food was in.</Text>
        </VStack>
      )}

      <WalkCompare meals={data.meals} />

      {data.fingerChecks.length > 0 && <SensorVsFinger checks={data.fingerChecks} gap={data.fingerGap} />}

      {data.workouts.length > 0 && (
        <VStack gap={2}>
          <Heading level={2}>Walks and workouts</Heading>
          <List edge="outset">
            {data.workouts.slice(0, 8).map(w => (
              <ListItem key={w.start_at} label={`${dayTime(w.start_at)} ${nice(w.workout_type)}`}
                description={w.response ? `${u.g(w.response.start)} → ${u.g(w.response.atEnd)} ${u.unit}` : 'No sensor readings'}
                endContent={<Text type="code" size="lg">{w.response ? u.d(w.response.change) : '–'}</Text>} />
            ))}
          </List>
        </VStack>
      )}

      <Text type="supporting">Patterns in your own numbers, not a diagnosis. Your doctor or diabetes educator is the one to ask about treatment.</Text>
    </VStack>
  );
}

/** How the sensor compares with finger-pricks taken at the same time, over these 4 weeks. */
function SensorVsFinger({checks, gap}: {checks: FingerCheck[]; gap: FingerSummary | null}) {
  const u = useUnits();
  if (!gap) return null;
  const lean = Math.abs(gap.meanDiff) < 0.3 ? 'reads about the same as' : `reads ${u.d(gap.meanDiff).slice(1)} ${u.unit} ${gap.meanDiff > 0 ? 'higher' : 'lower'} than`;
  return (
    <VStack gap={2}>
      <Heading level={2}>Sensor and finger-prick</Heading>
      <Grid columns={2} gap={3}>
        <Stat label="Usual gap" value={u.d(gap.meanAbsDiff).slice(1)} sub={`${u.unit}, about ${gap.meanAbsPct}%`} />
        <Stat label="Compared" value={String(gap.count)} sub={`finger-prick${gap.count === 1 ? '' : 's'}`} />
      </Grid>
      <Text color="secondary">On average your sensor {lean} your finger-pricks.</Text>
      <List edge="outset">
        {checks.slice(0, 5).map(c => (
          <ListItem key={c.t} startContent={<FingerMark size={20} />} label={dayTime(new Date(c.t).toISOString())}
            description={`Finger-prick ${u.g(c.finger)}, sensor ${u.g(c.sensor)}`} endContent={<Text type="code" size="lg">{u.d(c.diff)}</Text>} />
        ))}
      </List>
      <Text type="supporting">Sensor minus finger-prick. A sensor runs 5 to 15 minutes behind blood, so some gap is normal.</Text>
    </VStack>
  );
}

/** A number card, as on Today: a label, a big number and a short line under it. */
function Stat({label, value, sub, accent = false}: {label: string; value: string; sub?: string; accent?: boolean}) {
  return (
    <Card padding={3}>
      <VStack gap={0.5}>
        <Text type="supporting">{label}</Text>
        <Text type="code" size="2xl" color={accent ? 'accent' : undefined}>{value}</Text>
        {sub && <Text type="supporting">{sub}</Text>}
      </VStack>
    </Card>
  );
}

function WeekCompare({thisWeek, lastWeek}: {thisWeek: Period; lastWeek: Period}) {
  const u = useUnits();
  const t = thisWeek, l = lastWeek;
  const vsGlucose = t.glucose && l.glucose ? `${u.d(t.glucose.mean - l.glucose.mean)} vs last week` : undefined;
  const vsRange = t.glucose && l.glucose ? `${t.glucose.in39to10 - l.glucose.in39to10 >= 0 ? '+' : '−'}${Math.abs(t.glucose.in39to10 - l.glucose.in39to10)} vs last week` : `at ${u.band} ${u.unit}`;
  const vsSteps = t.steps != null && l.steps != null ? `${t.steps - l.steps >= 0 ? '+' : '−'}${Math.abs(t.steps - l.steps).toLocaleString('en-AU')} vs last week` : 'a day';
  return (
    <VStack gap={2}>
      <Heading level={2}>Last 7 days</Heading>
      <Grid columns={2} gap={3}>
        <Stat label="In range" value={t.glucose ? `${t.glucose.in39to10}%` : '–'} sub={vsRange} accent />
        <Stat label={`Average, ${u.unit}`} value={t.glucose ? u.g(t.glucose.mean) : '–'} sub={vsGlucose} />
        <Stat label="Steps a day" value={t.steps == null ? '–' : t.steps.toLocaleString('en-AU')} sub={vsSteps} />
        <Stat label="Sleep a night" value={t.sleepMinutes ? hm(t.sleepMinutes) : '–'} />
      </Grid>
    </VStack>
  );
}

function DailyChart({daily}: {daily: Data['daily']}) {
  const {token} = useTheme();
  const u = useUnits();
  const muted = token('--color-text-secondary');
  const rows = daily.map(d => ({...d, v: d.mean == null ? null : toUnit(d.mean, u.unit), label: new Date(d.day + 'T12:00:00').toLocaleDateString('en-AU', {day: 'numeric'})}));
  return (
    <VStack gap={2}>
      <Heading level={2}>Daily average, last 14 days</Heading>
      <Card padding={3}>
        <ResponsiveContainer width="100%" height={150}>
          <ComposedChart data={rows} margin={{top: 4, right: 4, bottom: 0, left: -24}}>
            <XAxis dataKey="label" tickLine={false} axisLine={false} stroke={muted} tick={{fill: muted, fontSize: 11}} interval={1} />
            <YAxis domain={['dataMin - 0.5', 'dataMax + 0.5']} tickLine={false} axisLine={false} stroke={muted} tick={{fill: muted, fontSize: 11}}
              tickFormatter={v => (u.unit === 'mg/dL' ? String(Math.round(Number(v))) : Number(v).toFixed(1))} tickCount={4} />
            <Line dataKey="v" stroke={token('--color-text-primary')} strokeWidth={2} dot={{r: 3}} connectNulls={false} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </Card>
      <Text type="supporting">{u.unit}, one dot a day.</Text>
    </VStack>
  );
}

function MealDetail({meal, series, onClose}: {meal: MealInsight; series: Data['series']; onClose: () => void}) {
  const {token} = useTheme();
  const u = useUnits();
  const t0 = Date.parse(meal.eaten_at);
  const pts = useMemo(() => series.filter(p => p.t >= t0 - 30 * 60e3 && p.t <= t0 + 180 * 60e3).map(p => ({m: Math.round((p.t - t0) / 60e3), v: toUnit(p.mmol, u.unit)})), [series, t0, u.unit]);
  const r = meal.response;
  const muted = token('--color-text-secondary');
  return (
    <Card padding={4}>
      <VStack gap={3}>
        <HStack justify="between" vAlign="start">
          <VStack gap={0.5} style={{flex: 1, minWidth: 0}}>
            <Heading level={2}>{mealTitle(meal)}</Heading>
            <Text color="secondary">{(meal.items ?? []).map(i => i.name).join(', ')}{meal.carbs_g != null ? `, about ${Math.round(meal.carbs_g)} g carbs` : ''}</Text>
          </VStack>
          <Button variant="ghost" label="Close" clickAction={onClose} />
        </HStack>
        {pts.length > 3 ? (
          <ResponsiveContainer width="100%" height={170}>
            <ComposedChart data={pts} margin={{top: 4, right: 4, bottom: 0, left: -24}}>
              <ReferenceArea y1={toUnit(3.9, u.unit)} y2={toUnit(10, u.unit)} fill={token('--color-accent-muted')} fillOpacity={0.6} stroke="none" ifOverflow="hidden" />
              {r && <ReferenceLine y={toUnit(r.start, u.unit)} stroke={muted} strokeDasharray="3 3" />}
              <ReferenceLine x={0} stroke={token('--color-data-categorical-orange')} strokeDasharray="3 3" />
              <XAxis dataKey="m" type="number" domain={[-30, 180]} ticks={[0, 60, 120, 180]} tickFormatter={m => (m === 0 ? 'meal' : `${m / 60} h`)}
                tickLine={false} axisLine={false} stroke={muted} tick={{fill: muted, fontSize: 11}} />
              <YAxis domain={[toUnit(2, u.unit), 'dataMax + 1']} tickLine={false} axisLine={false} stroke={muted} tick={{fill: muted, fontSize: 11}} allowDecimals={false} />
              <Line dataKey="v" dot={false} stroke={token('--color-text-primary')} strokeWidth={2} isAnimationActive={false} />
            </ComposedChart>
          </ResponsiveContainer>
        ) : <Text color="secondary">No sensor readings around this meal.</Text>}
        {r ? (
          <Grid columns={2} gap={3}>
            <Stat label="Rise" value={u.d(r.rise)} sub={`${u.unit}, from ${u.g(r.start)}`} />
            <Stat label="Peak" value={`${r.minutesToPeak} min`} sub={r.minutesToReturn != null ? `back near start at ${r.minutesToReturn} min` : 'not back within 3 h'} />
          </Grid>
        ) : <Text color="secondary">Not enough sensor readings around this meal yet.</Text>}
        {meal.overlapped && <Text type="supporting">Another meal came within 2 hours, so this curve mixes both. It's left out of the food list.</Text>}
        {meal.walkedAfter && <Text type="supporting">You walked or exercised within an hour after.</Text>}
      </VStack>
    </Card>
  );
}

function WalkCompare({meals}: {meals: MealInsight[]}) {
  const u = useUnits();
  const clean = meals.filter(m => m.response && !m.overlapped);
  const walked = clean.filter(m => m.walkedAfter), sat = clean.filter(m => !m.walkedAfter);
  if (walked.length < 2 || sat.length < 2) return null;
  const med = (xs: MealInsight[]) => { const s = xs.map(m => m.response!.rise).sort((a, b) => a - b); const k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
  return (
    <VStack gap={2}>
      <Heading level={2}>Moving after meals</Heading>
      <Grid columns={2} gap={3}>
        <Stat label="With a walk" value={u.d(med(walked))} sub={`${walked.length} meals`} accent />
        <Stat label="Without" value={u.d(med(sat))} sub={`${sat.length} meals`} />
      </Grid>
      <Text type="supporting">Typical rise in {u.unit}, with a walk or workout within an hour of eating. A hint, since different meals are mixed together.</Text>
    </VStack>
  );
}

const nice = (t: string) => t.replace(/([A-Z])/g, ' $1').toLowerCase().replace(/^./, c => c.toUpperCase());
const hm = (m: number) => `${Math.floor(m / 60)}h ${m % 60}m`;
const dayTime = (iso: string) => new Date(iso).toLocaleString('en-AU', {weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit'});
const mealTitle = (m: MealInsight) => `${dayTime(m.eaten_at)} ${m.meal_type ? nice(m.meal_type) : 'Meal'}`;
function mealLine(m: MealInsight) {
  const foods = (m.items ?? []).map(i => i.name).join(', ');
  if (!m.response) return `${foods} · waiting for sensor readings`;
  if (m.overlapped) return `${foods} · mixed with the next meal`;
  return foods;
}
