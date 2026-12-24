/**
 * Charts and helpers shared by Insights and its Compare panel: periods, the typical-day chart, a two-bar comparison
 * and a number card. Everything is drawn in the person's glucose unit; the maths stays in mmol/L (lib/glucoseMetrics).
 */
import type {ReactNode} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {Text} from '@astryxdesign/core/Text';
import {Card} from '@astryxdesign/core/Card';
import {useTheme} from '@astryxdesign/core/theme';
import {Area, Bar, BarChart, Cell, ComposedChart, LabelList, Line, ReferenceArea, ResponsiveContainer, XAxis, YAxis} from 'recharts';
import {type DayBin, type Point} from '../../lib/glucoseMetrics';
import type {MealInsight} from '../../lib/insightsData';
import {toUnit, useUnits} from '../../lib/units';

export const DAY = 864e5;
export type Window = {key: string; label: string; from: number; to: number};
export const hourOfLocal = (t: number) => { const d = new Date(t); return d.getHours() + d.getMinutes() / 60; };
export const dayOfLocal = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const inWindow = (t: number, w: Window) => t >= w.from && t < w.to;
export const clean = (meals: MealInsight[]) => meals.filter(m => m.response && !m.overlapped);

/** The last N days, and the N days before them. */
export function periodPair(days: number, now = Date.now()): [Window, Window] {
  const name = days === 28 ? '4 weeks' : `${days} days`;
  return [{key: `last${days}`, label: `Last ${name}`, from: now - days * DAY, to: now},
    {key: `prev${days}`, label: `The ${name} before`, from: now - 2 * days * DAY, to: now - days * DAY}];
}

/** Choices for "compare two periods": the rolling periods, then each of the last 8 weeks (Monday to Sunday). */
export function windowChoices(now = Date.now()): Window[] {
  const out = [...periodPair(7, now), ...periodPair(14, now), ...periodPair(28, now)];
  const monday = new Date(now); monday.setHours(0, 0, 0, 0); monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  for (let i = 0; i < 8; i++) {
    const from = new Date(monday); from.setDate(from.getDate() - 7 * i);
    const to = new Date(from); to.setDate(to.getDate() + 7);
    out.push({key: `week${i}`, label: i === 0 ? 'This week' : `Week of ${from.toLocaleDateString('en-AU', {day: 'numeric', month: 'short'})}`, from: +from, to: Math.min(+to, now)});
  }
  return out;
}

/** A number card, as on Today: a label, a big number and a short line under it. */
export function Stat({label, value, sub, accent = false}: {label: string; value: string; sub?: string; accent?: boolean}) {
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

/** A chart in a card with a title and a one-line caption. */
export function ChartCard({title, caption, children}: {title: string; caption?: string; children: ReactNode}) {
  return (
    <Card padding={3}>
      <VStack gap={2}>
        <Text weight="semibold">{title}</Text>
        {children}
        {caption && <Text type="supporting">{caption}</Text>}
      </VStack>
    </Card>
  );
}

const hourLabel = (h: number) => (h === 0 || h === 24 ? '12am' : h === 12 ? '12pm' : h < 12 ? `${h}am` : `${h - 12}pm`);

/** "Your typical day": the median by time of day, with the middle half of readings as a band. A second day can be overlaid. */
export function TypicalDayChart({bins, compare, height = 190}: {bins: DayBin[]; compare?: DayBin[]; height?: number}) {
  const {token} = useTheme();
  const u = useUnits();
  const muted = token('--color-text-secondary');
  const v = (x: number) => toUnit(x, u.unit);
  const byHour = new Map<number, Record<string, number | number[]>>();
  for (const b of bins) byHour.set(b.hour, {hour: b.hour, band: [v(b.p25), v(b.p75)], median: v(b.median)});
  for (const b of compare ?? []) byHour.set(b.hour, {...(byHour.get(b.hour) ?? {hour: b.hour}), other: v(b.median)});
  const rows = [...byHour.values()].sort((a, b) => (a.hour as number) - (b.hour as number));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={rows} margin={{top: 4, right: 6, bottom: 0, left: -22}}>
        <ReferenceArea y1={v(3.9)} y2={v(10)} fill={token('--color-background-muted')} fillOpacity={0.7} stroke="none" ifOverflow="hidden" />
        <XAxis dataKey="hour" type="number" domain={[0, 24]} ticks={[0, 6, 12, 18, 24]} tickFormatter={hourLabel}
          tickLine={false} axisLine={false} stroke={muted} tick={{fill: muted, fontSize: 11}} />
        <YAxis domain={[v(3), 'dataMax + 1']} tickLine={false} axisLine={false} stroke={muted} tick={{fill: muted, fontSize: 11}} allowDecimals={false} />
        <Area dataKey="band" stroke="none" fill={token('--color-accent')} fillOpacity={0.18} isAnimationActive={false} connectNulls />
        <Line dataKey="median" stroke={token('--color-text-primary')} strokeWidth={2.5} dot={false} isAnimationActive={false} connectNulls />
        {compare && <Line dataKey="other" stroke={token('--color-accent')} strokeWidth={2.5} strokeDasharray="5 4" dot={false} isAnimationActive={false} connectNulls />}
      </ComposedChart>
    </ResponsiveContainer>
  );
}

/** Horizontal bars, biggest first, with the value at the end of each bar. Tapping a bar calls onPick. */
export function RiseBars({rows, onPick, picked}: {rows: {key: string; label: string; mmol: number; n: number}[]; onPick?: (key: string) => void; picked?: string | null}) {
  const {token} = useTheme();
  const u = useUnits();
  const muted = token('--color-text-secondary');
  const data = rows.map(r => ({...r, v: Math.max(0, toUnit(r.mmol, u.unit))}));
  return (
    <ResponsiveContainer width="100%" height={Math.max(80, data.length * 36)}>
      <BarChart data={data} layout="vertical" margin={{top: 0, right: 44, bottom: 0, left: 0}} barCategoryGap={8}>
        <XAxis type="number" hide domain={[0, 'dataMax']} />
        <YAxis type="category" dataKey="label" width={112} tickLine={false} axisLine={false} tick={{fill: muted, fontSize: 12}} />
        <Bar dataKey="v" radius={[0, 6, 6, 0]} isAnimationActive={false} onClick={d => { const k = (d as unknown as {payload?: {key?: string}}).payload?.key; if (k) onPick?.(k); }} cursor={onPick ? 'pointer' : undefined}>
          {data.map(r => <Cell key={r.key} fill={picked && picked !== r.key ? token('--color-background-muted') : token('--color-accent')} />)}
          <LabelList dataKey="mmol" position="right" formatter={m => u.d(Number(m))} style={{fill: token('--color-text-primary'), fontFamily: 'var(--font-family-code)', fontSize: 12}} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Every meal's curve from 30 min before to 3 h after, laid over each other, relative to its own start. */
export function MealCurves({meals, series}: {meals: MealInsight[]; series: Point[]}) {
  const {token} = useTheme();
  const u = useUnits();
  const muted = token('--color-text-secondary');
  const rows = new Map<number, Record<string, number>>();
  meals.forEach((m, i) => {
    const t0 = Date.parse(m.eaten_at), start = m.response!.start;
    for (const p of series) {
      if (p.t < t0 - 30 * 60e3 || p.t > t0 + 180 * 60e3) continue;
      const min = Math.round((p.t - t0) / 60e3 / 5) * 5;
      rows.set(min, {...(rows.get(min) ?? {m: min}), [`c${i}`]: toUnit(p.mmol - start, u.unit)});
    }
  });
  const data = [...rows.values()].sort((a, b) => a.m - b.m);
  return (
    <ResponsiveContainer width="100%" height={170}>
      <ComposedChart data={data} margin={{top: 4, right: 6, bottom: 0, left: -22}}>
        <XAxis dataKey="m" type="number" domain={[-30, 180]} ticks={[0, 60, 120, 180]} tickFormatter={m => (m === 0 ? 'meal' : `${m / 60} h`)}
          tickLine={false} axisLine={false} stroke={muted} tick={{fill: muted, fontSize: 11}} />
        <YAxis tickLine={false} axisLine={false} stroke={muted} tick={{fill: muted, fontSize: 11}} allowDecimals={false} />
        {meals.map((_, i) => <Line key={i} dataKey={`c${i}`} stroke={token('--color-accent')} strokeOpacity={0.55} strokeWidth={2} dot={false} isAnimationActive={false} connectNulls />)}
      </ComposedChart>
    </ResponsiveContainer>
  );
}

/** Two values side by side as bars, for a quick visual comparison. */
export function PairBars({a, b}: {a: {label: string; mmol: number | null}; b: {label: string; mmol: number | null}}) {
  const {token} = useTheme();
  const u = useUnits();
  const muted = token('--color-text-secondary');
  const data = [a, b].map((x, i) => ({label: x.label, v: x.mmol == null ? 0 : Math.max(0, toUnit(x.mmol, u.unit)), mmol: x.mmol ?? 0, i}));
  return (
    <ResponsiveContainer width="100%" height={110}>
      <BarChart data={data} layout="vertical" margin={{top: 0, right: 44, bottom: 0, left: 0}} barCategoryGap={10}>
        <XAxis type="number" hide domain={[0, 'dataMax']} />
        <YAxis type="category" dataKey="label" width={112} tickLine={false} axisLine={false} tick={{fill: muted, fontSize: 12}} />
        <Bar dataKey="v" radius={[0, 6, 6, 0]} isAnimationActive={false}>
          {data.map(r => <Cell key={r.i} fill={r.i === 0 ? token('--color-accent') : token('--color-text-secondary')} />)}
          <LabelList dataKey="mmol" position="right" formatter={m => u.d(Number(m))} style={{fill: token('--color-text-primary'), fontFamily: 'var(--font-family-code)', fontSize: 12}} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
