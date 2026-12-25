/**
 * Insights: Body (weight over time, each DEXA scan against the one before) and Blood tests (each result over time,
 * beside the lab's own printed range). Private to the person, so not shown when viewing family. Wellness wording:
 * results are compared only with the lab's range and with the person's own earlier results, never interpreted.
 */
import {useEffect, useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Grid} from '@astryxdesign/core/Grid';
import {Card} from '@astryxdesign/core/Card';
import {List, ListItem} from '@astryxdesign/core/List';
import {useTheme} from '@astryxdesign/core/theme';
import {ComposedChart, Line, ReferenceArea, ResponsiveContainer, XAxis, YAxis} from 'recharts';
import {groupTests, loadBody, loadLabs, rangeSide, rangeText, type BodyRow, type LabResultRow, type TestSeries} from '../../lib/health';
import {PREVIEW, sampleBody, sampleLabs} from '../../lib/previewData';
import {ChartCard, Stat} from './charts';
import {TapCue} from '../TapCue';

const fmtDate = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString('en-AU', {day: 'numeric', month: 'short', year: 'numeric'});
const signed = (x: number, digits = 1) => `${x >= 0 ? '+' : '−'}${Math.abs(x).toFixed(digits)}`;

export function BodyAndBlood({uid, refreshKey}: {uid: string; refreshKey: number}) {
  const [body, setBody] = useState<BodyRow[] | null>(null);
  const [tests, setTests] = useState<TestSeries[] | null>(null);
  useEffect(() => {
    if (PREVIEW) { setBody(sampleBody()); setTests(groupTests(sampleLabs())); return; }
    loadBody(uid).then(setBody, () => setBody([]));
    loadLabs(uid).then(l => setTests(groupTests(l.results)), () => setTests([]));
  }, [uid, refreshKey]);
  return (
    <>
      {body && body.length > 0 && <BodySection rows={body} />}
      {tests && tests.length > 0 && <BloodSection tests={tests} />}
    </>
  );
}

function BodySection({rows}: {rows: BodyRow[]}) {
  const weights = rows.filter(r => r.weight_kg != null);
  const scans = rows.filter(r => r.source === 'dexa' || r.visceral_fat_g != null || r.lean_mass_kg != null);
  const latest = weights[0];
  // Compared with the weigh-in closest to 30 days before the latest, or the one before if there's nothing that old.
  const monthAgo = latest && (weights.find(w => Date.parse(latest.measured_at) - Date.parse(w.measured_at) >= 28 * 864e5) ?? weights[1]);
  const fat = rows.find(r => r.body_fat_pct != null);
  const vat = scans.find(r => r.visceral_fat_g != null);
  return (
    <VStack gap={3}>
      <VStack gap={1}>
        <Heading level={2}>Body</Heading>
        <Text type="supporting">From your DEXA scans, weigh-ins and smart scale.</Text>
      </VStack>
      <Grid columns={2} gap={3}>
        <Stat label="Weight, kg" value={latest ? latest.weight_kg!.toFixed(1) : '–'} accent
          sub={latest && monthAgo ? `${signed(latest.weight_kg! - monthAgo.weight_kg!)} since ${fmtDate(monthAgo.measured_at)}` : latest ? fmtDate(latest.measured_at) : undefined} />
        <Stat label="Body fat" value={fat ? `${fat.body_fat_pct}%` : '–'} sub={fat ? `${fat.source === 'dexa' ? 'DEXA' : fat.source === 'health_connect' ? 'scale' : 'typed in'}, ${fmtDate(fat.measured_at)}` : undefined} />
        {vat && <Stat label="Visceral fat, g" value={String(Math.round(vat.visceral_fat_g!))} sub={`DEXA, ${fmtDate(vat.measured_at)}`} />}
        {scans.find(r => r.lean_mass_kg != null) && (() => { const l = scans.find(r => r.lean_mass_kg != null)!; return <Stat label="Lean mass, kg" value={l.lean_mass_kg!.toFixed(1)} sub={fmtDate(l.measured_at)} />; })()}
      </Grid>
      {weights.length >= 2 && (
        <ChartCard title="Weight over time" caption="Every weigh-in and scan, in kg.">
          <TrendChart rows={[...weights].reverse().map(w => ({t: Date.parse(w.measured_at), v: w.weight_kg!}))} />
        </ChartCard>
      )}
      {scans.length >= 1 && <ScanTable scans={scans} />}
      <Text type="supporting">Visceral fat is the fat around the organs; less of it usually goes with steadier blood sugar. Bone results are kept but not shown here: ask your doctor about those.</Text>
    </VStack>
  );
}

/** The latest scan beside the one before it, measurement by measurement. */
function ScanTable({scans}: {scans: BodyRow[]}) {
  const [a, b] = scans; // newest first
  const lines: [string, (r: BodyRow) => number | null, string, number][] = [
    ['Weight', r => r.weight_kg, 'kg', 1], ['Body fat', r => r.body_fat_pct, '%', 1], ['Fat mass', r => r.fat_mass_kg, 'kg', 1],
    ['Lean mass', r => r.lean_mass_kg, 'kg', 1], ['Visceral fat', r => r.visceral_fat_g, 'g', 0],
    ['Belly (android) fat', r => r.regions?.android_fat_pct ?? null, '%', 1], ['Trunk fat', r => r.regions?.trunk_fat_pct ?? null, '%', 1],
  ];
  const shown = lines.filter(([, f]) => f(a) != null);
  return (
    <ChartCard title={b ? 'Your last two scans' : 'Your scan'} caption={b ? `${fmtDate(b.measured_at)} and ${fmtDate(a.measured_at)}.` : fmtDate(a.measured_at)}>
      <VStack gap={1}>
        {shown.map(([label, f, unit, dp]) => {
          const now = f(a)!, before = b ? f(b) : null;
          return (
            <HStack key={label} justify="between">
              <Text>{label}</Text>
              <Text type="code">{before != null ? `${before.toFixed(dp)} → ` : ''}{now.toFixed(dp)} {unit}{before != null ? `  (${signed(now - before, dp)})` : ''}</Text>
            </HStack>
          );
        })}
      </VStack>
    </ChartCard>
  );
}

function BloodSection({tests}: {tests: TestSeries[]}) {
  const [open, setOpen] = useState<string | null>(null);
  const latestDate = tests.flatMap(t => t.results.map(r => r.collected_on)).sort().pop();
  return (
    <VStack gap={3}>
      <VStack gap={1}>
        <Heading level={2}>Blood tests</Heading>
        <Text type="supporting">Latest results{latestDate ? ` (most recent ${fmtDate(latestDate)})` : ''}, beside the lab's own range. Tap one to see it over time.</Text>
      </VStack>
      <List edge="outset">
        {tests.map(t => {
          const r = t.results[0], side = rangeSide(r), range = rangeText(r);
          return (
            <VStack key={t.key} gap={2}>
              <ListItem isSelected={open === t.key} onClick={() => setOpen(open === t.key ? null : t.key)} label={t.label}
                description={side ? `${side === 'within' ? 'Within' : side === 'above' ? 'Above' : 'Below'} the lab's range${range ? ` (${range})` : ''}` : range ? `Lab's range ${range}` : fmtDate(r.collected_on)}
                endContent={<TapCue kind="expands" isOpen={open === t.key}><Text type="code" size="lg">{valueText(r)}</Text></TapCue>} />
              {open === t.key && <Card padding={3}><TestDetail series={t} /></Card>}
            </VStack>
          );
        })}
      </List>
      <Text type="supporting">The app only places each result beside the lab's own range and your earlier results. What a result means for you is a conversation for your doctor.</Text>
    </VStack>
  );
}

const valueText = (r: LabResultRow) => `${r.value ?? r.value_text ?? ''}${r.unit ? ` ${r.unit}` : ''}`;

function TestDetail({series}: {series: TestSeries}) {
  const nums = series.results.filter(r => r.value != null);
  const r0 = series.results[0];
  return (
    <VStack gap={2}>
      {nums.length >= 2 && <TrendChart rows={[...nums].reverse().map(r => ({t: Date.parse(`${r.collected_on}T12:00:00`), v: r.value!}))} band={[r0.ref_low, r0.ref_high]} />}
      <VStack gap={1}>
        {series.results.map(r => (
          <HStack key={r.id} justify="between">
            <Text type="supporting">{fmtDate(r.collected_on)}</Text>
            <Text type="code">{valueText(r)}{r.flag ? `  (${r.flag})` : ''}</Text>
          </HStack>
        ))}
      </VStack>
    </VStack>
  );
}

/** A line over dates, with an optional shaded band (the lab's range). */
function TrendChart({rows, band}: {rows: {t: number; v: number}[]; band?: [number | null, number | null]}) {
  const {token} = useTheme();
  const muted = token('--color-text-secondary');
  const span = rows.length ? rows[rows.length - 1].t - rows[0].t : 0;
  const fmt = (t: number) => new Date(t).toLocaleDateString('en-AU', span > 300 * 864e5 ? {month: 'short', year: '2-digit'} : {day: 'numeric', month: 'short'});
  const lo = band?.[0] ?? null, hi = band?.[1] ?? null;
  return (
    <ResponsiveContainer width="100%" height={150}>
      <ComposedChart data={rows} margin={{top: 6, right: 8, bottom: 0, left: -18}}>
        {(lo != null || hi != null) && <ReferenceArea y1={lo ?? 0} y2={hi ?? undefined} fill={token('--color-background-muted')} fillOpacity={0.7} stroke="none" ifOverflow="hidden" />}
        <XAxis dataKey="t" type="number" scale="time" domain={['dataMin', 'dataMax']} tickFormatter={fmt} tickCount={4}
          tickLine={false} axisLine={false} stroke={muted} tick={{fill: muted, fontSize: 11}} />
        <YAxis domain={[(m: number) => Math.floor(Math.min(m, lo ?? m) * 0.95), (m: number) => Math.ceil(Math.max(m, hi ?? m) * 1.05)]}
          tickLine={false} axisLine={false} stroke={muted} tick={{fill: muted, fontSize: 11}} tickCount={4} />
        <Line dataKey="v" stroke={token('--color-accent')} strokeWidth={2.5} dot={{r: 3, fill: token('--color-accent')}} isAnimationActive={false} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
