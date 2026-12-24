// The coach's "compare" tool: the same comparisons as Insights → Compare two things, worked out in code from the
// person's last 8 weeks, so the coach quotes real numbers and never estimates a comparison itself.
// Results are in mmol/L (keys ending _mmol); the coach converts them with inUnit() for mg/dL readers.
import type {SupabaseClient} from 'npm:@supabase/supabase-js@2.121.0';
import {compareRises, foodKey, mealResponse, oneSource, overlaps, summarise, typicalDay, type Point, type Reading} from './glucose_metrics.ts';
import {TZ, sydneyDay} from './week_numbers.ts';

const DAY = 864e5;
type Meal = {eaten_at: string; meal_type: string | null; items: {name: string}[]; rise: number | null; clean: boolean; walked: boolean};
export type CompareData = {series: Point[]; meals: Meal[]; now: number};

const hourParts = new Intl.DateTimeFormat('en-AU', {timeZone: TZ, hour: 'numeric', minute: 'numeric', hourCycle: 'h23'});
const sydneyHour = (t: number) => { const p = hourParts.formatToParts(t); return Number(p.find(x => x.type === 'hour')!.value) + Number(p.find(x => x.type === 'minute')!.value) / 60; };
const weekdayFmt = new Intl.DateTimeFormat('en-AU', {timeZone: TZ, weekday: 'short'});
const isWeekend = (t: number) => ['Sat', 'Sun'].includes(weekdayFmt.format(t));
// Sydney midnight for a YYYY-MM-DD date, allowing for daylight saving (UTC+10 or +11).
const wallFmt = new Intl.DateTimeFormat('en-CA', {timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});
function sydneyMidnight(date: string): number {
  const utc = Date.parse(date + 'T00:00:00Z');
  const p = Object.fromEntries(wallFmt.formatToParts(utc).map(x => [x.type, x.value]));
  const wall = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
  return utc - (wall - utc);
}

/** Loads the last 8 weeks once per coach message, only when the coach asks to compare. */
export async function loadCompareData(db: SupabaseClient, uid: string, now: number): Promise<CompareData> {
  const from = new Date(now - 56 * DAY).toISOString();
  const rows: Reading[] = [];
  for (let page = 0; page < 20; page++) {
    const {data, error} = await db.from('glucose_readings').select('measured_at, mmol, source').eq('user_id', uid).neq('source', 'fingerprick')
      .gte('measured_at', from).order('measured_at').range(page * 1000, page * 1000 + 999);
    if (error) throw error;
    rows.push(...((data as Reading[]) ?? []));
    if (!data || data.length < 1000) break;
  }
  const series = oneSource(rows);
  const [{data: meals}, {data: workouts}] = await Promise.all([
    db.from('meals').select('eaten_at, meal_type, items').eq('user_id', uid).gte('eaten_at', from).order('eaten_at'),
    db.from('workouts').select('start_at').eq('user_id', uid).gte('start_at', from),
  ]);
  const ms = (meals ?? []) as {eaten_at: string; meal_type: string | null; items: {name: string}[]}[];
  return {series, now, meals: ms.map(m => {
    const t = Date.parse(m.eaten_at), r = mealResponse(series, t);
    return {...m, items: m.items ?? [], rise: r?.rise ?? null, clean: !!r && !overlaps(m.eaten_at, ms),
      walked: ((workouts ?? []) as {start_at: string}[]).some(w => { const s = Date.parse(w.start_at); return s >= t && s - t <= 3600e3; })};
  })};
}

type Range = {label: string; from: number; to: number};
/** "last_7_days", "previous_14_days", or {from: "2026-12-01", to: "2026-12-07"} (Sydney dates, inclusive). */
function range(spec: unknown, now: number): Range | string {
  if (typeof spec === 'string') {
    const m = spec.match(/^(last|previous)_(7|14|28)_days$/);
    if (!m) return `Unknown period "${spec}". Use last_7_days, previous_7_days, last_14_days, previous_14_days, last_28_days, previous_28_days, or {from, to} dates.`;
    const d = Number(m[2]), back = m[1] === 'last' ? 0 : 1;
    return {label: `${m[1] === 'last' ? 'last' : 'the previous'} ${d} days`, from: now - (back + 1) * d * DAY, to: now - back * d * DAY};
  }
  const o = spec as {from?: string; to?: string} | null;
  if (o?.from && o?.to && /^\d{4}-\d{2}-\d{2}$/.test(o.from) && /^\d{4}-\d{2}-\d{2}$/.test(o.to)) {
    // Midnight to midnight in Sydney.
    const start = sydneyMidnight(o.from), end = sydneyMidnight(o.to) + DAY;
    return {label: `${o.from} to ${o.to}`, from: start, to: end};
  }
  return 'A period needs a name like last_7_days, or {from: "YYYY-MM-DD", to: "YYYY-MM-DD"}.';
}

const foodsIn = (meals: Meal[]) => {
  const by = new Map<string, {name: string; meals: number}>();
  for (const m of meals.filter(x => x.clean)) for (const i of m.items) {
    const k = foodKey(i.name); if (!k) continue;
    const e = by.get(k) ?? {name: i.name, meals: 0}; e.meals++; by.set(k, e);
  }
  return [...by.values()].sort((a, b) => b.meals - a.meals);
};
const risesOf = (ms: Meal[]) => ms.filter(m => m.clean && m.rise != null).map(m => m.rise!);
const sideOf = (label: string, c: ReturnType<typeof compareRises>['a']) => ({label, meals: c.n, typical_rise_mmol: c.median});
const riseResult = (aLabel: string, bLabel: string, c: ReturnType<typeof compareRises>) => ({
  a: sideOf(aLabel, c.a), b: sideOf(bLabel, c.b), enough_data: c.enough,
  a_minus_b_mmol: c.difference, more_meals_needed: c.enough ? undefined : {[aLabel]: c.needA, [bLabel]: c.needB},
  note: 'Typical rise from before the meal to its peak; meals with another meal within 2 hours are left out. Needs 3 meals on each side.',
});

/** Runs one comparison. Returns a plain object for the coach, or {error} explaining what to ask for instead. */
export function runCompare(data: CompareData, input: Record<string, unknown>): Record<string, unknown> {
  const kind = input.kind;
  if (kind === 'periods' || kind === 'typical_day') {
    const A = range(input.a ?? 'last_7_days', data.now);
    if (typeof A === 'string') return {error: A};
    const side = (r: Range) => {
      const pts = data.series.filter(p => p.t >= r.from && p.t < r.to);
      const s = summarise(pts);
      const ms = data.meals.filter(m => { const t = Date.parse(m.eaten_at); return t >= r.from && t < r.to; });
      const rise = compareRises(risesOf(ms), []).a;
      return {label: r.label, days_with_sensor_data: new Set(pts.map(p => sydneyDay(p.t))).size,
        average_mmol: s?.mean ?? null, in_range_percent: s?.in39to10 ?? null, meals_logged: ms.length, typical_meal_rise_mmol: rise.median, pts};
    };
    if (kind === 'typical_day') {
      const a = side(A);
      const bins = typicalDay(a.pts, sydneyHour, 120);
      return {period: a.label, by_time_of_day: bins.map(b => ({from_hour: b.hour - 1, usual_mmol: b.median, low_mmol: b.p25, high_mmol: b.p75})),
        note: 'Usual level (median) for each 2 hours of the day, with the middle half of readings (low to high).'};
    }
    const B = range(input.b ?? 'previous_7_days', data.now);
    if (typeof B === 'string') return {error: B};
    const {pts: _a, ...a} = side(A), {pts: _b, ...b} = side(B);
    return {a, b, average_difference_mmol: a.average_mmol != null && b.average_mmol != null ? Math.round((a.average_mmol - b.average_mmol) * 10) / 10 : null,
      note: 'Averages and time in range (3.9–10 mmol/L) come from the sensor only.'};
  }
  if (kind === 'foods') {
    const foods = foodsIn(data.meals);
    const find = (q: unknown) => typeof q === 'string' ? foods.find(f => foodKey(f.name) === foodKey(q)) ?? foods.find(f => f.name.toLowerCase().includes(q.toLowerCase())) : undefined;
    const fa = find(input.a), fb = find(input.b);
    if (!fa || !fb) return {error: `Food not found: ${!fa ? input.a : input.b}.`, foods_available: foods.slice(0, 25).map(f => `${f.name} (${f.meals} meals)`)};
    const has = (f: {name: string}) => (m: Meal) => m.items.some(i => foodKey(i.name) === foodKey(f.name));
    return riseResult(fa.name, fb.name, compareRises(risesOf(data.meals.filter(has(fa))), risesOf(data.meals.filter(has(fb)))));
  }
  if (kind === 'walk') {
    const scope = typeof input.scope === 'string' ? input.scope.toLowerCase() : 'all';
    const ms = data.meals.filter(m => scope === 'all' || m.meal_type === scope || m.items.some(i => foodKey(i.name) === foodKey(scope)));
    return {...riseResult('With a walk', 'Without', compareRises(risesOf(ms.filter(m => m.walked)), risesOf(ms.filter(m => !m.walked)))), meals_in_scope: scope};
  }
  if (kind === 'weekdays') {
    const wd = summarise(data.series.filter(p => !isWeekend(p.t))), we = summarise(data.series.filter(p => isWeekend(p.t)));
    const c = compareRises(risesOf(data.meals.filter(m => !isWeekend(Date.parse(m.eaten_at)))), risesOf(data.meals.filter(m => isWeekend(Date.parse(m.eaten_at)))));
    return {weekday_average_mmol: wd?.mean ?? null, weekend_average_mmol: we?.mean ?? null,
      weekday_in_range_percent: wd?.in39to10 ?? null, weekend_in_range_percent: we?.in39to10 ?? null, meals: riseResult('Weekdays', 'Weekends', c)};
  }
  return {error: 'kind must be periods, typical_day, foods, walk or weekdays.'};
}

export const COMPARE_TOOL = {
  name: 'compare',
  description: 'Compare the person\'s own data over the last 8 weeks, worked out by the app. Use for any question that compares periods, foods, meals with and without a walk, weekdays and weekends, or asks about their typical day. Quote only the numbers it returns.',
  input_schema: {type: 'object' as const, properties: {
    kind: {type: 'string', enum: ['periods', 'typical_day', 'foods', 'walk', 'weekdays']},
    a: {description: 'periods/typical_day: last_7_days, previous_7_days, last_14_days, previous_14_days, last_28_days, previous_28_days, or {from, to} Sydney dates (YYYY-MM-DD). foods: a food name.'},
    b: {description: 'periods: the second period. foods: the second food name.'},
    scope: {type: 'string', description: 'walk only: all, breakfast, lunch, dinner, or a food name.'},
  }, required: ['kind']},
};
