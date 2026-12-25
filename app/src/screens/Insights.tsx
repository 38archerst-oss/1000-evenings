import {useCallback, useEffect, useMemo, useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {Heading} from '@astryxdesign/core/Heading';
import {PageTitle} from '../components/PageTitle';
import {Text} from '@astryxdesign/core/Text';
import {Card} from '@astryxdesign/core/Card';
import {Button} from '@astryxdesign/core/Button';
import {HStack} from '@astryxdesign/core/HStack';
import {Grid} from '@astryxdesign/core/Grid';
import {Icon} from '@astryxdesign/core/Icon';
import {List, ListItem} from '@astryxdesign/core/List';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {useTheme} from '@astryxdesign/core/theme';
import {ArrowsRightLeftIcon} from '@heroicons/react/24/outline';
import {ComposedChart, Line, ReferenceArea, ReferenceLine, ResponsiveContainer, XAxis, YAxis} from 'recharts';
import {supabase} from '../lib/supabase';
import {build, loadInsights, type Insights as Data, type MealInsight} from '../lib/insightsData';
import {compareRises, dailyStats, fingerpricks, foodKey, oneSource, rankFoods, sleepVsNextDay, summarise, typicalDay, type FingerCheck, type FingerSummary} from '../lib/glucoseMetrics';
import {PREVIEW, sampleWeeks} from '../lib/previewData';
import {track} from '../lib/analytics';
import {toUnit, useUnits} from '../lib/units';
import {FingerMark, Petal} from '../components/DayDial';
import {ChartCard, MealCurves, PairBars, RiseBars, Stat, TypicalDayChart, clean, dayOfLocal, hourOfLocal, inWindow, periodPair} from '../components/insights/charts';
import {ComparePanel} from '../components/insights/ComparePanel';
import {ActivitySection, FingerPrickSection} from '../components/insights/FingerPricks';
import {BodyAndBlood} from '../components/insights/BodyAndBlood';
import {GoalsSection} from '../components/insights/GoalsSection';
import {Discoveries} from '../components/insights/Discoveries';
import {TapCue} from '../components/TapCue';

type Report = {id?: number; week_start: string; summary: string; focus: string | null; created_at: string};
type Days = 7 | 14 | 28;
const readDays = (): Days => { try { const v = Number(localStorage.getItem('te-insights-days')); return v === 14 || v === 28 ? v : 7; } catch { return 7; } };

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
        // ?nosensor in the preview shows Insights as it looks before any sensor readings arrive.
        const sensor = new URLSearchParams(location.search).has('nosensor') ? [] : s.readings.filter(r => r.source !== 'fingerprick');
        setData(build(oneSource(sensor), s.meals, s.workouts, s.activity, fingerpricks(s.readings), s.marks, s.meterAverages));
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
  const [days, setDays] = useState<Days>(readDays);
  const [comparing, setComparing] = useState(false);
  const [food, setFood] = useState<string | null>(null);
  const u = useUnits();
  const pick = (d: Days) => { setDays(d); setFood(null); try { localStorage.setItem('te-insights-days', String(d)); } catch { /* private mode */ } };

  // Everything below is worked out for the chosen period, and the same length before it.
  const view = useMemo(() => {
    if (!data) return null;
    const [cur, prev] = periodPair(days);
    const pts = data.series.filter(p => inWindow(p.t, cur)), prevPts = data.series.filter(p => inWindow(p.t, prev));
    const meals = clean(data.meals).filter(m => inWindow(Date.parse(m.eaten_at), cur));
    const act = (w: typeof cur) => data.activityDays.filter(a => { const t = Date.parse(a.day + 'T12:00:00'); return t >= w.from && t < w.to; });
    const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((s, x) => s + x, 0) / xs.length) : null);
    const steps = (w: typeof cur) => avg(act(w).map(a => a.steps).filter((x): x is number => x != null && x > 0));
    const sleep = (w: typeof cur) => avg(act(w).map(a => a.sleep).filter((x): x is number => x != null && x > 0));
    const daily = dailyStats(pts, dayOfLocal);
    const meanByDay = new Map(dailyStats(data.series, dayOfLocal).map(d => [d.day, d.mean]));
    const nights = act(cur).filter(a => a.sleep && a.sleep > 0).map(a => ({sleepMinutes: a.sleep!, nextDayMean: meanByDay.get(a.day)}))
      .filter((n): n is {sleepMinutes: number; nextDayMean: number} => n.nextDayMean != null);
    return {cur, prev, sum: summarise(pts), prevSum: summarise(prevPts), bins: typicalDay(pts, hourOfLocal), daily,
      meals, foods: rankFoods(meals, 2).slice(0, 8), walk: compareRises(meals.filter(m => m.walkedAfter).map(m => m.response!.rise), meals.filter(m => !m.walkedAfter).map(m => m.response!.rise), 2),
      sleep: sleepVsNextDay(nights), steps: steps(cur), prevSteps: steps(prev), sleepMin: sleep(cur)};
  }, [data, days]);

  if (error) return <VStack gap={4}><PageTitle title="Insights" /><Text color="secondary">Insights could not load: {error}</Text></VStack>;
  if (!data || !view) return <VStack gap={4}><PageTitle title="Insights" /><Text color="secondary">Working out your numbers…</Text></VStack>;

  const recent = showAll ? data.meals : data.meals.slice(0, 5);
  const sel = data.meals.find(m => m.id === selected) ?? null;
  const t = view.sum, l = view.prevSum;
  const foodMeals = food ? view.meals.filter(m => (m.items ?? []).some(i => foodKey(i.name) === food)) : [];
  const periodName = days === 28 ? '4 weeks' : `${days} days`;

  return (
    <VStack gap={5}>
      <PageTitle title={viewingOther ? `${name}'s insights` : 'Insights'} subtitle={`Last ${periodName}`} />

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

      {!viewingOther && <GoalsSection uid={uid} data={data} refreshKey={refreshKey} />}

      {!viewingOther && <Discoveries data={data} />}

      <VStack gap={2}>
        <SegmentedControl label="Period" value={String(days)} onChange={v => pick(Number(v) as Days)} layout="fill">
          <SegmentedControlItem value="7" label="7 days" />
          <SegmentedControlItem value="14" label="14 days" />
          <SegmentedControlItem value="28" label="4 weeks" />
        </SegmentedControl>
        <Button label="Compare two things" width="100%" icon={<Icon icon={ArrowsRightLeftIcon} />} clickAction={() => { setComparing(true); track('insights_compare_opened'); }} />
      </VStack>

      <Grid columns={2} gap={3}>
        <Stat label="In range" value={t ? `${t.in39to10}%` : '–'} accent
          sub={t && l ? `${t.in39to10 - l.in39to10 >= 0 ? '+' : '−'}${Math.abs(t.in39to10 - l.in39to10)} vs before` : `at ${u.band} ${u.unit}`} />
        <Stat label={`Average, ${u.unit}`} value={t ? u.g(t.mean) : '–'} sub={t && l ? `${u.d(t.mean - l.mean)} vs before` : undefined} />
        <Stat label="Steps a day" value={view.steps == null ? '–' : view.steps.toLocaleString('en-AU')}
          sub={view.steps != null && view.prevSteps != null ? `${view.steps - view.prevSteps >= 0 ? '+' : '−'}${Math.abs(view.steps - view.prevSteps).toLocaleString('en-AU')} vs before` : undefined} />
        <Stat label="Sleep a night" value={view.sleepMin ? hm(view.sleepMin) : '–'} />
      </Grid>

      {!t ? <Text color="secondary">Charts appear once there are sensor readings for this period. Set it up on the Me tab.</Text> : (
        <>
          <ChartCard title="Your typical day" caption={`Each time of day across the last ${periodName}: the line is the usual level, the shading where most readings fall. Grey band: ${u.band} ${u.unit}.`}>
            <TypicalDayChart bins={view.bins} />
          </ChartCard>

          {view.daily.length >= 3 && (
            <ChartCard title="Day by day" caption={`Average for each day, in ${u.unit}.`}>
              <DailyTrend daily={view.daily} />
            </ChartCard>
          )}
        </>
      )}

      <FingerPrickSection fingers={data.fingers} averages={data.meterAverages} cur={view.cur} prev={view.prev} periodName={periodName} />

      {view.foods.length > 0 && (
        <ChartCard title="Foods that raised you most" caption={`Typical rise in ${u.unit} of the meals each food was in. Tap a bar to see those meals.`}>
          <RiseBars rows={view.foods.map(f => ({key: f.key, label: f.name, mmol: f.medianRise, n: f.meals}))} picked={food}
            onPick={k => { setFood(food === k ? null : k); track('insights_food_opened'); }} />
          {food && foodMeals.length > 0 && (
            <VStack gap={1}>
              <Text weight="semibold">{view.foods.find(f => f.key === food)?.name}: {foodMeals.length} meals</Text>
              <MealCurves meals={foodMeals} series={data.series} />
              <Text type="supporting">Each line is one meal, from its own starting level ({u.unit}).</Text>
            </VStack>
          )}
        </ChartCard>
      )}

      {(view.walk.enough || view.sleep.some(s => s.nights > 0)) && (
        <ChartCard title="Habits">
          {view.walk.enough && (
            <VStack gap={1}>
              <Text type="supporting">Typical meal rise, with a walk within an hour and without</Text>
              <PairBars a={{label: `With a walk (${view.walk.a.n})`, mmol: view.walk.a.median}} b={{label: `Without (${view.walk.b.n})`, mmol: view.walk.b.median}} />
            </VStack>
          )}
          {view.sleep.filter(s => s.nights > 0).length >= 2 && (
            <VStack gap={1}>
              <Text type="supporting">Average glucose the day after, by how long you slept</Text>
              <SleepBars buckets={view.sleep} />
            </VStack>
          )}
        </ChartCard>
      )}

      {data.fingerChecks.length > 0 && <SensorVsFinger checks={data.fingerChecks} gap={data.fingerGap} />}

      <ActivitySection days={data.activityDays} cur={view.cur} />

      {!viewingOther && <BodyAndBlood uid={uid} refreshKey={refreshKey} />}

      {sel && <MealDetail meal={sel} series={data.series} onClose={() => setSelected(null)} />}

      <VStack gap={2}>
        <Heading level={2}>Every meal</Heading>
        {data.meals.length ? (
          <>
            <List edge="outset">
              {recent.map(m => (
                <ListItem key={m.id} isSelected={m.id === selected} startContent={<Petal size={22} />}
                  onClick={() => { if (m.id !== selected) track('insights_meal_opened'); setSelected(m.id === selected ? null : m.id); }}
                  label={mealTitle(m)} description={mealLine(m)}
                  endContent={<TapCue kind="expands" isOpen={m.id === selected}><Text type="code" size="lg">{m.response && !m.overlapped ? u.d(m.response.rise) : '–'}</Text></TapCue>} />
              ))}
            </List>
            {data.meals.length > 5 && <HStack><Button variant="ghost" label={showAll ? 'Show fewer' : `Show all ${data.meals.length}`} clickAction={() => setShowAll(!showAll)} /></HStack>}
          </>
        ) : <Text color="secondary">No meals in the last 8 weeks yet.</Text>}
      </VStack>

      <Text type="supporting">Patterns in your own numbers, not a diagnosis. Your doctor or diabetes educator is the one to ask about treatment.</Text>

      <ComparePanel data={data} isOpen={comparing} onClose={() => setComparing(false)} />
    </VStack>
  );
}

function DailyTrend({daily}: {daily: {day: string; mean: number; inRange: number}[]}) {
  const {token} = useTheme();
  const u = useUnits();
  const muted = token('--color-text-secondary');
  const rows = daily.map(d => ({label: new Date(d.day + 'T12:00:00').toLocaleDateString('en-AU', {day: 'numeric', month: 'short'}), v: toUnit(d.mean, u.unit)}));
  return (
    <ResponsiveContainer width="100%" height={150}>
      <ComposedChart data={rows} margin={{top: 4, right: 6, bottom: 0, left: -22}}>
        <ReferenceArea y1={toUnit(3.9, u.unit)} y2={toUnit(10, u.unit)} fill={token('--color-background-muted')} fillOpacity={0.7} stroke="none" ifOverflow="hidden" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} stroke={muted} tick={{fill: muted, fontSize: 11}} interval="preserveStartEnd" minTickGap={24} />
        <YAxis domain={['dataMin - 1', 'dataMax + 1']} tickLine={false} axisLine={false} stroke={muted} tick={{fill: muted, fontSize: 11}}
          tickFormatter={v => (u.unit === 'mg/dL' ? String(Math.round(Number(v))) : Number(v).toFixed(1))} tickCount={4} />
        <Line dataKey="v" stroke={token('--color-text-primary')} strokeWidth={2.5} dot={{r: 3, fill: token('--color-text-primary')}} isAnimationActive={false} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

function SleepBars({buckets}: {buckets: {label: string; nights: number; nextDayMean: number | null}[]}) {
  const u = useUnits();
  const shown = buckets.filter(b => b.nights > 0 && b.nextDayMean != null);
  return (
    <VStack gap={1}>
      {shown.map(b => (
        <HStack key={b.label} justify="between">
          <Text>{b.label} <Text type="supporting">({b.nights} night{b.nights === 1 ? '' : 's'})</Text></Text>
          <Text type="code">{u.g(b.nextDayMean!)} {u.unit}</Text>
        </HStack>
      ))}
    </VStack>
  );
}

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
        {checks.slice(0, 5).map((c, i) => (
          <ListItem key={`${c.t}-${i}`} startContent={<FingerMark size={20} />} label={dayTime(new Date(c.t).toISOString())}
            description={`Finger-prick ${u.g(c.finger)}, sensor ${u.g(c.sensor)}`} endContent={<Text type="code" size="lg">{u.d(c.diff)}</Text>} />
        ))}
      </List>
      <Text type="supporting">Sensor minus finger-prick. A sensor runs 5 to 15 minutes behind blood, so some gap is normal.</Text>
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
