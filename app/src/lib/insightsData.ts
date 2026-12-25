/** Loads what Insights needs for the last few weeks and works out every meal's and workout's response. */
import {supabase} from './supabase';
import {compareFingerpricks, exerciseResponse, fingerSummary, fingerpricks, mealResponse, oneSource, overlaps, rankFoods, summarise,
  type ExerciseResponse, type FingerCheck, type FingerPoint, type FingerSummary, type MealResponse, type Point, type RankedFood, type Reading, type Summary} from './glucoseMetrics';
import {localDay} from './healthSync';

export type MealRow = {id: string; eaten_at: string; meal_type: string | null; items: {name: string; grams?: number | null}[]; carbs_g: number | null; photo_paths: string[]};
export type WorkoutRow = {start_at: string; end_at: string; workout_type: string; avg_hr: number | null};
export type DayRow = {day: string; source: string; steps: number | null; sleep_minutes: number | null};

export type MealInsight = MealRow & {response: MealResponse | null; overlapped: boolean; walkedAfter: boolean};
export type WorkoutInsight = WorkoutRow & {response: ExerciseResponse | null};
export type Period = {glucose: Summary | null; steps: number | null; sleepMinutes: number | null; days: number};
export type Insights = {
  series: Point[]; meals: MealInsight[]; workouts: WorkoutInsight[]; foods: RankedFood[];
  thisWeek: Period; lastWeek: Period; daily: {day: string; mean: number | null; steps: number | null}[];
  /** Finger-pricks next to the sensor at the same moment (newest first), and the usual gap over these weeks. */
  fingerChecks: FingerCheck[]; fingerGap: FingerSummary | null;
  /** Steps and sleep per local day (Health Connect first, imports fill gaps). */
  activityDays: {day: string; steps: number | null; sleep: number | null}[];
  /** Every finger-prick (control checks left out) with its meal tag, oldest first. Counted even with no sensor. */
  fingers: FingerPoint[];
  /** The latest of each average the meter showed (photographed), newest first. */
  meterAverages: MeterAverage[];
};
export type MarkRow = {measured_at: string; meal_marker: string | null};
export type MeterAverage = {days: number; glucose_mmol: number; readings: number | null; meal_marker: string | null; seen_at: string};

const DAY = 864e5;

/** Supabase returns at most 1,000 rows per request, so readings are fetched in pages. */
async function allReadings(uid: string, from: Date): Promise<Reading[]> {
  const out: Reading[] = [];
  for (let page = 0; page < 40; page++) {
    const {data, error} = await supabase.from('glucose_readings').select('measured_at, mmol, source').eq('user_id', uid)
      .gte('measured_at', from.toISOString()).order('measured_at').range(page * 1000, page * 1000 + 999);
    if (error) throw error;
    out.push(...((data as Reading[]) ?? []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

/** Eight weeks, so the longest period (28 days) can be compared with the 28 days before it. */
export async function loadInsights(uid: string, days = 56): Promise<Insights> {
  const from = new Date(Date.now() - days * DAY);
  const [readings, {data: meals}, {data: workouts}, {data: activity}, {data: marks}, {data: averages}] = await Promise.all([
    allReadings(uid, from),
    supabase.from('meals').select('id, eaten_at, meal_type, items, carbs_g, photo_paths').eq('user_id', uid).gte('eaten_at', from.toISOString()).order('eaten_at'),
    supabase.from('workouts').select('start_at, end_at, workout_type, avg_hr').eq('user_id', uid).gte('start_at', from.toISOString()).order('start_at'),
    supabase.from('activity_daily').select('day, source, steps, sleep_minutes').eq('user_id', uid).gte('day', localDay(from)),
    supabase.from('meter_readings').select('measured_at, meal_marker').eq('user_id', uid).gte('measured_at', from.toISOString()),
    supabase.from('meter_averages').select('days, glucose_mmol, readings, meal_marker, seen_at').eq('user_id', uid).order('seen_at', {ascending: false}).limit(20),
  ]);
  // The sensor makes the curve; finger-pricks are kept apart and compared with it.
  return build(oneSource(readings.filter(r => r.source !== 'fingerprick')), (meals as MealRow[]) ?? [], (workouts as WorkoutRow[]) ?? [], (activity as DayRow[]) ?? [],
    fingerpricks(readings), (marks as MarkRow[]) ?? [], (averages as MeterAverage[]) ?? []);
}

export function build(series: Point[], meals: MealRow[], workouts: WorkoutRow[], activity: DayRow[], fingers: Point[] = [], marks: MarkRow[] = [], averages: MeterAverage[] = []): Insights {
  const mealInsights: MealInsight[] = meals.map(m => {
    const t = Date.parse(m.eaten_at);
    return {...m, response: mealResponse(series, t), overlapped: overlaps(m.eaten_at, meals),
      walkedAfter: workouts.some(w => { const s = Date.parse(w.start_at); return s >= t && s - t <= 60 * 60e3; })};
  }).reverse();
  const workoutInsights = workouts.map(w => ({...w, response: exerciseResponse(series, Date.parse(w.start_at), Date.parse(w.end_at))})).reverse();

  // One row per day: Health Connect first, a Google Fit import fills the gaps.
  const byDay = new Map<string, {steps: number | null; sleep: number | null}>();
  for (const a of [...activity].sort((x, y) => (x.source === 'health_connect' ? 1 : 0) - (y.source === 'health_connect' ? 1 : 0))) {
    const prev = byDay.get(a.day);
    byDay.set(a.day, {steps: a.steps ?? prev?.steps ?? null, sleep: a.sleep_minutes ?? prev?.sleep ?? null});
  }
  const now = Date.now();
  const period = (fromDays: number, toDays: number): Period => {
    const lo = now - fromDays * DAY, hi = now - toDays * DAY;
    const dayKeys = Array.from({length: fromDays - toDays}, (_, i) => localDay(new Date(lo + i * DAY + DAY / 2)));
    const steps = dayKeys.map(d => byDay.get(d)?.steps).filter((x): x is number => x != null);
    const sleep = dayKeys.map(d => byDay.get(d)?.sleep).filter((x): x is number => x != null && x > 0);
    const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null);
    return {glucose: summarise(series.filter(p => p.t >= lo && p.t < hi)), steps: avg(steps), sleepMinutes: avg(sleep), days: dayKeys.length};
  };
  const daily = Array.from({length: 14}, (_, i) => {
    const d = new Date(now - (13 - i) * DAY);
    const key = localDay(d);
    const pts = series.filter(p => localDay(new Date(p.t)) === key);
    return {day: key, mean: pts.length >= 12 ? Math.round((pts.reduce((a, p) => a + p.mmol, 0) / pts.length) * 10) / 10 : null, steps: byDay.get(key)?.steps ?? null};
  });
  // Meal tags come from the reading as saved in the app (finger-pricks from a meter's own app have none).
  // Control solution checks never reach the curve, so they aren't here either.
  const markAt = new Map(marks.map(m => [Date.parse(m.measured_at), m.meal_marker]));
  // Only finger-pricks with a sensor reading close by can be compared; a lone finger-prick curve (no sensor) has none.
  const fingerChecks = series.length ? compareFingerpricks(series, fingers) : [];
  return {series, meals: mealInsights, workouts: workoutInsights, foods: rankFoods(mealInsights), thisWeek: period(7, 0), lastWeek: period(14, 7), daily,
    fingerChecks: [...fingerChecks].reverse(), fingerGap: fingerSummary(fingerChecks),
    activityDays: [...byDay.entries()].map(([day, v]) => ({day, ...v})).sort((a, b) => a.day.localeCompare(b.day)),
    fingers: fingers.map(p => ({...p, marker: markAt.get(p.t) ?? null})),
    meterAverages: averages.filter((a, i) => averages.findIndex(b => b.days === a.days && b.meal_marker === a.meal_marker) === i)};
}
