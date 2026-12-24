/**
 * The Day Dial: the last 24 hours of glucose drawn around a clock face, midnight at the top, running clockwise.
 * The further from the centre, the higher the glucose. The calm band is 3.9–10 mmol/L; the line turns coral only
 * above 10. Meals are gold petals at the time they were eaten. Finger-pricks are hollow diamonds at their own value, so
 * the gap to the sensor line shows. The latest reading sits in the centre.
 * Colours come from the theme tokens, so it follows Clear Night and Clear Day.
 */
import type {Point} from '../lib/glucoseMetrics';

export const RANGE = {low: 3.9, high: 10};
const SIZE = 320, C = SIZE / 2;
const R_IN = 68, R_OUT = 124; // radius for the lowest and highest glucose on the scale
const V_MIN = 2;

/** A meal petal: the shape that marks a meal everywhere in the app. Points outward from its base at (0, 0). */
export const PETAL = 'M0 0 C 7 -6 7 -15 0 -22 C -7 -15 -7 -6 0 0Z';

/** A finger-prick: a small hollow diamond, centred on (0, 0). */
export const DIAMOND = 'M0 -7 L7 0 L0 7 L-7 0Z';

export function FingerMark({size = 18}: {size?: number}) {
  return (
    <svg width={size} height={size} viewBox="-9 -9 18 18" aria-hidden="true">
      <path d={DIAMOND} fill="var(--color-background-body)" stroke="var(--color-text-primary)" strokeWidth={2.5} strokeLinejoin="round" />
    </svg>
  );
}

export function Petal({size = 28}: {size?: number}) {
  return (
    <svg width={size} height={size} viewBox="-12 -24 24 26" aria-hidden="true">
      <path d={PETAL} fill="var(--color-data-categorical-orange)" />
    </svg>
  );
}

const hourOf = (t: number) => { const d = new Date(t); return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600; };
const angle = (h: number) => (h / 24) * 2 * Math.PI - Math.PI / 2;
const at = (h: number, r: number): [number, number] => [C + r * Math.cos(angle(h)), C + r * Math.sin(angle(h))];
const f = (n: number) => n.toFixed(1);

function ring(r1: number, r2: number) {
  // A full annulus as one path (two circles, even-odd fill).
  return `M${C - r2} ${C}a${r2} ${r2} 0 1 0 ${2 * r2} 0a${r2} ${r2} 0 1 0 ${-2 * r2} 0Z` +
    `M${C - r1} ${C}a${r1} ${r1} 0 1 0 ${2 * r1} 0a${r1} ${r1} 0 1 0 ${-2 * r1} 0Z`;
}

export function DayDial({series, meals, fingers = [], vMax, centre, label}: {
  series: Point[]; meals: {t: number; high: boolean}[]; fingers?: Point[]; vMax: number; centre: {value: string; unit: string; note: string}; label: string;
}) {
  const rad = (v: number) => R_IN + ((Math.min(Math.max(v, V_MIN), vMax) - V_MIN) / (vMax - V_MIN)) * (R_OUT - R_IN);

  // Split the curve into runs: break at gaps over 20 minutes, and where it crosses above or below the top of the range.
  const runs: {high: boolean; pts: [number, number][]}[] = [];
  let prev: Point | null = null;
  for (const p of series) {
    const high = p.mmol > RANGE.high;
    const xy = at(hourOf(p.t), rad(p.mmol));
    const last = runs[runs.length - 1];
    if (!last || !prev || p.t - prev.t > 20 * 60e3) runs.push({high, pts: [xy]});
    else if (last.high !== high) { last.pts.push(xy); runs.push({high, pts: [last.pts[last.pts.length - 2], xy]}); }
    else last.pts.push(xy);
    prev = p;
  }
  const latest = series[series.length - 1];
  const now = latest ? at(hourOf(latest.t), rad(latest.mmol)) : null;
  const ticks = Array.from({length: 24}, (_, h) => h);

  return (
    <svg viewBox={`-24 -4 ${SIZE + 48} ${SIZE + 8}`} width="100%" role="img" aria-label={label} style={{maxWidth: SIZE + 48, display: 'block', marginInline: 'auto'}}>
      <path d={ring(rad(RANGE.low), rad(RANGE.high))} fill="var(--color-background-muted)" fillRule="evenodd" />
      {ticks.map(h => {
        const major = h % 6 === 0;
        const [x1, y1] = at(h, R_OUT + (major ? 2 : 4)), [x2, y2] = at(h, R_OUT + 8);
        return <line key={h} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--color-text-secondary)" strokeWidth={major ? 2 : 1} strokeLinecap="round" opacity={major ? 1 : 0.6} />;
      })}
      {([['12am', 0], ['6am', 6], ['12pm', 12], ['6pm', 18]] as const).map(([t, h]) => {
        const [x, y] = at(h, R_OUT + 24);
        return <text key={t} x={x} y={y + 5} textAnchor="middle" fontSize={14} fill="var(--color-text-secondary)" fontFamily="var(--font-family-body)">{t}</text>;
      })}
      {runs.filter(r => r.pts.length > 1).map((r, i) => (
        <polyline key={i} points={r.pts.map(([x, y]) => `${f(x)},${f(y)}`).join(' ')} fill="none"
          stroke={r.high ? 'var(--color-error)' : 'var(--color-text-primary)'} strokeWidth={r.high ? 3.5 : 2.5} strokeLinecap="round" strokeLinejoin="round" />
      ))}
      {meals.map(m => {
        const h = hourOf(m.t), [x, y] = at(h, R_OUT + 10);
        return <path key={m.t} d={PETAL} transform={`translate(${f(x)} ${f(y)}) rotate(${f((h / 24) * 360)})`} fill="var(--color-data-categorical-orange)" />;
      })}
      {fingers.map(p => {
        const [x, y] = at(hourOf(p.t), rad(p.mmol));
        return <path key={p.t} d={DIAMOND} transform={`translate(${f(x)} ${f(y)})`} fill="var(--color-background-body)" stroke="var(--color-text-primary)" strokeWidth={2.5} strokeLinejoin="round" />;
      })}
      {now && <circle cx={now[0]} cy={now[1]} r={6} fill="var(--color-background-body)" stroke="var(--color-accent)" strokeWidth={3} />}
      <text x={C} y={C + 8} textAnchor="middle" fontSize={44} fontWeight={500} fill="var(--color-text-primary)" fontFamily="var(--font-family-code)">{centre.value}</text>
      <text x={C} y={C + 32} textAnchor="middle" fontSize={14} fill="var(--color-text-secondary)" fontFamily="var(--font-family-body)">{centre.unit}</text>
      <text x={C} y={C - 38} textAnchor="middle" fontSize={14} fill="var(--color-text-secondary)" fontFamily="var(--font-family-body)">{centre.note}</text>
    </svg>
  );
}
