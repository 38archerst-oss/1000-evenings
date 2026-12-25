/**
 * Insights sections that don't need a sensor: finger-pricks on their own (every reading, morning levels, by meal tag
 * and time of day, the meter's own averages) and steps and sleep day by day. All for the period chosen on Insights.
 */
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Grid} from '@astryxdesign/core/Grid';
import {List, ListItem} from '@astryxdesign/core/List';
import {useTheme} from '@astryxdesign/core/theme';
import {Bar, BarChart, ComposedChart, Line, ReferenceArea, ResponsiveContainer, Scatter, XAxis, YAxis} from 'recharts';
import {fingerStats, morningByDay, type FingerGroup, type FingerPoint} from '../../lib/glucoseMetrics';
import type {MeterAverage} from '../../lib/insightsData';
import {toUnit, useUnits} from '../../lib/units';
import {FingerMark} from '../DayDial';
import {ChartCard, Stat, dayOfLocal, hourOfLocal, inWindow, type Window} from './charts';

const shortDate = (t: number) => new Date(t).toLocaleDateString('en-AU', {day: 'numeric', month: 'short'});
const AVG_LABEL: Record<string, string> = {before_meal: 'before meals', after_meal: 'after meals'};

export function FingerPrickSection({fingers, averages, cur, prev, periodName}: {
  fingers: FingerPoint[]; averages: MeterAverage[]; cur: Window; prev: Window; periodName: string;
}) {
  const u = useUnits();
  if (!fingers.length && !averages.length) return null;
  const pts = fingers.filter(p => inWindow(p.t, cur));
  const st = fingerStats(pts, hourOfLocal), before = fingerStats(fingers.filter(p => inWindow(p.t, prev)), hourOfLocal);
  const mornings = morningByDay(pts, hourOfLocal, dayOfLocal);
  const tagged = st ? st.byMarker.reduce((s, g) => s + g.n, 0) : 0;
  return (
    <VStack gap={3}>
      <VStack gap={1}>
        <Heading level={2}>Finger-pricks</Heading>
        <Text type="supporting">Your meter readings on their own, from blood. Kept apart from the sensor.</Text>
      </VStack>
      {!st ? <Text color="secondary">No finger-pricks in the last {periodName}.</Text> : (
        <>
          <Grid columns={2} gap={3}>
            <Stat label={`Average, ${u.unit}`} value={u.g(st.mean)} accent
              sub={before && before.count >= 3 && st.count >= 3 ? `${u.d(st.mean - before.mean)} vs before` : `${st.count} reading${st.count === 1 ? '' : 's'}`} />
            <Stat label="Morning average" value={st.morning ? u.g(st.morning.mean) : '–'}
              sub={st.morning ? `${st.morning.n} reading${st.morning.n === 1 ? '' : 's'}` : 'none yet'} />
            <Stat label="Lowest" value={u.g(st.min)} />
            <Stat label="Highest" value={u.g(st.max)} />
          </Grid>

          <ChartCard title="Every reading" caption={`Each diamond is one finger-prick, in ${u.unit}. Grey band: ${u.band}.`}>
            <FingerTimeline pts={pts} cur={cur} />
          </ChartCard>

          {mornings.length >= 2 && (
            <ChartCard title="Morning readings" caption="The first reading each morning: tagged fasting, or taken 4 to 10 am and not after a meal.">
              <MorningTrend rows={mornings} />
            </ChartCard>
          )}

          <ChartCard title="By meal tag" caption={tagged ? 'Average of the readings with each tag.' : undefined}>
            {tagged ? <GroupRows groups={st.byMarker} />
              : <Text color="secondary">Tag readings as fasting, before or after a meal when you save them, and they'll be compared here.</Text>}
          </ChartCard>

          <ChartCard title="By time of day" caption="Average of the readings taken in each part of the day.">
            <GroupRows groups={st.byTime} />
          </ChartCard>
        </>
      )}

      {averages.length > 0 && (
        <VStack gap={1}>
          <Text weight="semibold">Your meter's own averages</Text>
          <List edge="outset">
            {averages.map(a => (
              <ListItem key={`${a.days}-${a.meal_marker}`} startContent={<FingerMark size={20} />}
                label={`${a.days}-day average${a.meal_marker && AVG_LABEL[a.meal_marker] ? `, ${AVG_LABEL[a.meal_marker]}` : ''}`}
                description={`${a.readings ? `${a.readings} readings, ` : ''}photographed ${shortDate(Date.parse(a.seen_at))}`}
                endContent={<Text type="code" size="lg">{u.g(Number(a.glucose_mmol))}</Text>} />
            ))}
          </List>
          <Text type="supporting">As the meter worked them out, including readings it holds that aren't in the app.</Text>
        </VStack>
      )}
    </VStack>
  );
}

/** Rows of label, number of readings and average level. */
function GroupRows({groups}: {groups: FingerGroup[]}) {
  const u = useUnits();
  return (
    <VStack gap={1}>
      {groups.map(g => (
        <HStack key={g.key} justify="between">
          <Text>{g.label} <Text type="supporting">({g.n})</Text></Text>
          <Text type="code">{u.g(g.mean)} {u.unit}</Text>
        </HStack>
      ))}
    </VStack>
  );
}

function Diamond(props: {cx?: number; cy?: number; fill: string; stroke: string}) {
  const {cx = 0, cy = 0, fill, stroke} = props, r = 5;
  return <path d={`M${cx} ${cy - r}L${cx + r} ${cy}L${cx} ${cy + r}L${cx - r} ${cy}Z`} fill={fill} stroke={stroke} strokeWidth={2} />;
}

/** Every finger-prick across the period, placed by date and time. */
function FingerTimeline({pts, cur}: {pts: FingerPoint[]; cur: Window}) {
  const {token} = useTheme();
  const u = useUnits();
  const muted = token('--color-text-secondary');
  const rows = pts.map(p => ({t: p.t, v: toUnit(p.mmol, u.unit)}));
  const days = (cur.to - cur.from) / 864e5;
  const ticks = Array.from({length: 4}, (_, i) => cur.from + ((i + 0.5) * (cur.to - cur.from)) / 4);
  return (
    <ResponsiveContainer width="100%" height={170}>
      <ComposedChart data={rows} margin={{top: 6, right: 8, bottom: 0, left: -22}}>
        <ReferenceArea y1={toUnit(3.9, u.unit)} y2={toUnit(10, u.unit)} fill={token('--color-background-muted')} fillOpacity={0.7} stroke="none" ifOverflow="hidden" />
        <XAxis dataKey="t" type="number" domain={[cur.from, cur.to]} ticks={ticks} tickFormatter={t => (days <= 7 ? new Date(t).toLocaleDateString('en-AU', {weekday: 'short'}) : shortDate(t))}
          tickLine={false} axisLine={false} stroke={muted} tick={{fill: muted, fontSize: 11}} />
        <YAxis dataKey="v" domain={[toUnit(3, u.unit), 'dataMax + 1']} tickLine={false} axisLine={false} stroke={muted} tick={{fill: muted, fontSize: 11}} allowDecimals={false} />
        <Scatter dataKey="v" isAnimationActive={false} shape={<Diamond fill={token('--color-background-card')} stroke={token('--color-text-primary')} />} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

function MorningTrend({rows}: {rows: {day: string; mmol: number}[]}) {
  const {token} = useTheme();
  const u = useUnits();
  const muted = token('--color-text-secondary');
  const data = rows.map(r => ({label: shortDate(Date.parse(r.day + 'T12:00:00')), v: toUnit(r.mmol, u.unit)}));
  return (
    <ResponsiveContainer width="100%" height={150}>
      <ComposedChart data={data} margin={{top: 4, right: 8, bottom: 0, left: -22}}>
        <XAxis dataKey="label" tickLine={false} axisLine={false} stroke={muted} tick={{fill: muted, fontSize: 11}} interval="preserveStartEnd" minTickGap={24} />
        <YAxis domain={['dataMin - 1', 'dataMax + 1']} tickLine={false} axisLine={false} stroke={muted} tick={{fill: muted, fontSize: 11}}
          tickFormatter={v => (u.unit === 'mg/dL' ? String(Math.round(Number(v))) : Number(v).toFixed(1))} tickCount={4} />
        <Line dataKey="v" stroke={token('--color-accent')} strokeWidth={2.5} dot={{r: 3, fill: token('--color-accent')}} isAnimationActive={false} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

/** Steps and sleep for each day of the period, from Health Connect (imports fill gaps). */
export function ActivitySection({days, cur}: {days: {day: string; steps: number | null; sleep: number | null}[]; cur: Window}) {
  const inPeriod = days.filter(a => inWindow(Date.parse(a.day + 'T12:00:00'), cur));
  const steps = inPeriod.filter(a => a.steps != null && a.steps > 0), sleep = inPeriod.filter(a => a.sleep != null && a.sleep > 0);
  if (!steps.length && !sleep.length) return null;
  return (
    <VStack gap={3}>
      <Heading level={2}>Activity and sleep</Heading>
      {steps.length > 0 && (
        <ChartCard title="Steps" caption="Steps each day.">
          <DayBars rows={steps.map(a => ({day: a.day, v: a.steps!}))} format={v => Math.round(v).toLocaleString('en-AU')} />
        </ChartCard>
      )}
      {sleep.length > 0 && (
        <ChartCard title="Sleep" caption="Hours asleep each night, on the morning it ended.">
          <DayBars rows={sleep.map(a => ({day: a.day, v: Math.round((a.sleep! / 60) * 10) / 10}))} format={v => `${v} h`} />
        </ChartCard>
      )}
    </VStack>
  );
}

function DayBars({rows, format}: {rows: {day: string; v: number}[]; format: (v: number) => string}) {
  const {token} = useTheme();
  const muted = token('--color-text-secondary');
  const data = rows.map(r => ({label: shortDate(Date.parse(r.day + 'T12:00:00')), v: r.v}));
  return (
    <ResponsiveContainer width="100%" height={150}>
      <BarChart data={data} margin={{top: 4, right: 8, bottom: 0, left: -10}}>
        <XAxis dataKey="label" tickLine={false} axisLine={false} stroke={muted} tick={{fill: muted, fontSize: 11}} interval="preserveStartEnd" minTickGap={20} />
        <YAxis tickLine={false} axisLine={false} stroke={muted} tick={{fill: muted, fontSize: 11}} tickFormatter={v => format(Number(v))} width={52} tickCount={4} />
        <Bar dataKey="v" fill={token('--color-accent')} radius={[4, 4, 0, 0]} isAnimationActive={false} maxBarSize={28} />
      </BarChart>
    </ResponsiveContainer>
  );
}
