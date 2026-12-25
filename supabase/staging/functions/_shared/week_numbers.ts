// "This week in numbers" for one person, worked out from the database. Used by the weekly report and the coach,
// so both describe the same numbers. Every number comes from here, never from the model.
import type {SupabaseClient} from 'npm:@supabase/supabase-js@2.121.0';
import {challengeWindow, compareFingerpricks, exerciseResponse, fingerStats, goalProgress, type Goal, fingerSummary, fingerpricks, mealResponse, oneSource, overlaps, rankFoods, summarise, type Reading} from './glucose_metrics.ts';

const DAY = 864e5;
export const TZ = 'Australia/Sydney';

export const sydneyDay = (t: number) => new Intl.DateTimeFormat('en-CA', {timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit'}).format(t);
const hourFmt = new Intl.DateTimeFormat('en-AU', {timeZone: TZ, hour: 'numeric', minute: 'numeric', hourCycle: 'h23'});
const sydneyHour = (t: number) => { const p = hourFmt.formatToParts(t); return Number(p.find(x => x.type === 'hour')!.value) + Number(p.find(x => x.type === 'minute')!.value) / 60; };
// Sydney midnight for a YYYY-MM-DD date, allowing for daylight saving.
const wallFmt = new Intl.DateTimeFormat('en-CA', {timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});
const sydneyMidnight = (date: string) => {
  const utc = Date.parse(date + 'T00:00:00Z');
  const p = Object.fromEntries(wallFmt.formatToParts(utc).map(x => [x.type, x.value]));
  return utc - (Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - utc);
};
const sydneyLabel = (iso: string) => new Intl.DateTimeFormat('en-AU', {timeZone: TZ, weekday: 'short', hour: 'numeric', minute: '2-digit'}).format(Date.parse(iso));

type Row = Reading & {meter_reading_id: string | null};
async function readings(db: SupabaseClient, uid: string, from: number): Promise<Row[]> {
  const out: Row[] = [];
  for (let page = 0; page < 20; page++) {
    const {data, error} = await db.from('glucose_readings').select('measured_at, mmol, source, meter_reading_id').eq('user_id', uid)
      .gte('measured_at', new Date(from).toISOString()).order('measured_at').range(page * 1000, page * 1000 + 999);
    if (error) throw error;
    out.push(...((data as Row[]) ?? []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

/** Everything the report says, as numbers. Also stored with the report. */
export async function weekNumbers(db: SupabaseClient, uid: string, end: number) {
  const start = end - 7 * DAY, prevStart = end - 14 * DAY;
  const rows = await readings(db, uid, prevStart);
  // The sensor makes the curve; finger-pricks are kept apart and compared with it.
  const series = oneSource(rows.filter(r => r.source !== 'fingerprick'));
  const fingers = fingerpricks(rows).filter(p => p.t >= start && p.t < end);
  const checks = compareFingerpricks(series, fingers);
  // Before/after a meal, fasting or bedtime, when the person marked it while logging the reading in the app.
  const meterIds = rows.filter(r => r.source === 'fingerprick' && r.meter_reading_id).map(r => r.meter_reading_id!);
  const {data: marks} = meterIds.length
    ? await db.from('meter_readings').select('measured_at, meal_marker').in('id', meterIds.slice(-200))
    : {data: [] as {measured_at: string; meal_marker: string | null}[]};
  const markAt = new Map(((marks ?? []) as {measured_at: string; meal_marker: string | null}[]).map(m => [Date.parse(m.measured_at), m.meal_marker]));
  const fingerNums = fingerStats(fingers.map(p => ({...p, marker: markAt.get(p.t) ?? null})), sydneyHour);
  const lastWeekFingers = fingerStats(fingerpricks(rows).filter(p => p.t >= prevStart && p.t < start).map(p => ({...p, marker: markAt.get(p.t) ?? null})), sydneyHour);
  const [{data: meals}, {data: workouts}, {data: activity}] = await Promise.all([
    db.from('meals').select('id, eaten_at, meal_type, items, carbs_g').eq('user_id', uid).gte('eaten_at', new Date(prevStart).toISOString()).order('eaten_at'),
    db.from('workouts').select('start_at, end_at, workout_type').eq('user_id', uid).gte('start_at', new Date(prevStart).toISOString()),
    db.from('activity_daily').select('day, source, steps, sleep_minutes').eq('user_id', uid).gte('day', sydneyDay(prevStart)),
  ]);
  const thisWeek = series.filter(p => p.t >= start && p.t < end), lastWeek = series.filter(p => p.t >= prevStart && p.t < start);
  const ms = ((meals ?? []) as {id: string; eaten_at: string; meal_type: string | null; items: {name: string}[]; carbs_g: number | null}[])
    .filter(m => Date.parse(m.eaten_at) >= start && Date.parse(m.eaten_at) < end)
    .map(m => {
      const t = Date.parse(m.eaten_at);
      return {...m, response: mealResponse(series, t), overlapped: overlaps(m.eaten_at, meals ?? []),
        walkedAfter: (workouts ?? []).some(w => { const s = Date.parse(w.start_at); return s >= t && s - t <= 3600e3; })};
    });
  const clean = ms.filter(m => m.response && !m.overlapped);
  const byRise = [...clean].sort((a, b) => b.response!.rise - a.response!.rise);
  const describe = (m: typeof clean[number]) => ({when: sydneyLabel(m.eaten_at), meal: m.meal_type, foods: (m.items ?? []).map(i => i.name),
    carbs_g: m.carbs_g, rise_mmol: m.response!.rise, minutes_to_peak: m.response!.minutesToPeak, walked_after: m.walkedAfter});
  const med = (xs: number[]) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b), k = s.length >> 1; return Math.round((s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2) * 10) / 10; };
  const acts = (activity ?? []) as {day: string; source: string; steps: number | null; sleep_minutes: number | null}[];
  const perDay = (lo: number, hi: number, k: 'steps' | 'sleep_minutes') => {
    const days = new Map<string, number>();
    for (const a of acts) if (a.day >= sydneyDay(lo) && a.day < sydneyDay(hi) && a[k] != null && (a.source === 'health_connect' || !days.has(a.day))) days.set(a.day, a[k]!);
    const v = [...days.values()].filter(x => x > 0);
    return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null;
  };
  // Goals use this week; challenges (up to 14 days) use their own window, so they get both weeks of meals and finger-pricks.
  const walked = (t: number) => (workouts ?? []).some(w => { const s = Date.parse(w.start_at); return s >= t && s - t <= 3600e3; });
  const goals = await goalsFor(db, uid, end, {from: start, to: end, series,
    meals: ((meals ?? []) as {eaten_at: string; meal_type: string | null}[]).map(m => ({t: Date.parse(m.eaten_at), mealType: m.meal_type, walkedAfter: walked(Date.parse(m.eaten_at))})),
    days: [...new Set(acts.map(a => a.day))].map(day => {
      const rs = acts.filter(a => a.day === day), pick = (k: 'steps' | 'sleep_minutes') => (rs.find(a => a.source === 'health_connect' && a[k] != null) ?? rs.find(a => a[k] != null))?.[k] ?? null;
      return {day, steps: pick('steps'), sleepMinutes: pick('sleep_minutes')};
    }),
    fingers: fingerpricks(rows).map(p => ({...p, marker: markAt.get(p.t) ?? null}))});
  const ws = ((workouts ?? []) as {start_at: string; end_at: string; workout_type: string}[]).filter(w => Date.parse(w.start_at) >= start && Date.parse(w.start_at) < end);
  return {
    week: {from: sydneyDay(start), to: sydneyDay(end - 1)},
    glucose_this_week: summarise(thisWeek), glucose_last_week: summarise(lastWeek),
    lowest_reading: thisWeek.length ? Math.min(...thisWeek.map(p => p.mmol)) : null,
    highest_reading: thisWeek.length ? Math.max(...thisWeek.map(p => p.mmol)) : null,
    meals_logged: ms.length, meals_with_full_glucose: clean.length,
    biggest_rises: byRise.slice(0, 3).map(describe), smallest_rises: byRise.slice(-2).reverse().map(describe),
    foods_ranked: rankFoods(clean as never, 2).slice(0, 6).map(f => ({food: f.name, meals: f.meals, median_rise_mmol: f.medianRise})),
    median_rise_with_walk_after: med(clean.filter(m => m.walkedAfter).map(m => m.response!.rise)),
    median_rise_without_walk: med(clean.filter(m => !m.walkedAfter).map(m => m.response!.rise)),
    workouts: ws.map(w => ({when: sydneyLabel(w.start_at), type: w.workout_type,
      minutes: Math.round((Date.parse(w.end_at) - Date.parse(w.start_at)) / 60e3),
      glucose_change_mmol: exerciseResponse(series, Date.parse(w.start_at), Date.parse(w.end_at))?.change ?? null})),
    steps_a_day: perDay(start, end, 'steps'), steps_a_day_last_week: perDay(prevStart, start, 'steps'),
    sleep_minutes_a_night: perDay(start, end, 'sleep_minutes'),
    // Finger-pricks this week, apart from the sensor. diff_mmol = sensor minus finger-prick (positive: sensor higher).
    finger_pricks: fingers.length ? {
      count: fingers.length,
      lowest_mmol: Math.min(...fingers.map(p => p.mmol)), highest_mmol: Math.max(...fingers.map(p => p.mmol)),
      average_mmol: fingerNums?.mean ?? null,
      // Morning: tagged fasting, or 4 to 10 am and not tagged after a meal.
      morning_average_mmol: fingerNums?.morning?.mean ?? null, morning_readings: fingerNums?.morning?.n ?? 0,
      last_week: lastWeekFingers ? {count: lastWeekFingers.count, average_mmol: lastWeekFingers.mean,
        morning_average_mmol: lastWeekFingers.morning?.mean ?? null, morning_readings: lastWeekFingers.morning?.n ?? 0} : null,
      by_meal_tag: fingerNums?.byMarker.map(g => ({tag: g.label, readings: g.n, average_mmol: g.mean})) ?? [],
      by_time_of_day: fingerNums?.byTime.map(g => ({part: g.label, readings: g.n, average_mmol: g.mean})) ?? [],
      compared_with_sensor: checks.length,
      usual_gap_mmol: fingerSummary(checks)?.meanAbsDiff ?? null, usual_gap_percent: fingerSummary(checks)?.meanAbsPct ?? null,
      sensor_minus_finger_average_mmol: fingerSummary(checks)?.meanDiff ?? null,
      readings: [...fingers].reverse().slice(0, 10).map(p => {
        const c = checks.find(x => x.t === p.t);
        return {when: sydneyLabel(new Date(p.t).toISOString()), finger_mmol: p.mmol, marked: markAt.get(p.t) ?? null,
          sensor_mmol: c?.sensor ?? null, diff_mmol: c?.diff ?? null};
      }),
    } : null,
    // Goals they set, or copied from their doctor, with this week's progress (counts and averages only).
    goals,
    recent_meals: [...ms].reverse().slice(0, 12).map(m => ({when: sydneyLabel(m.eaten_at), meal: m.meal_type, foods: (m.items ?? []).map(i => i.name),
      carbs_g: m.carbs_g, rise_mmol: m.response && !m.overlapped ? m.response.rise : null,
      note: !m.response ? 'not enough glucose data' : m.overlapped ? 'another meal within 2 h' : undefined, walked_after: m.walkedAfter})),
  };
}


const GOAL_TITLES: Record<string, string> = {walk_after_dinner: 'Walk after dinner (nights a week)', steps: 'Steps a day', sleep: 'Sleep (hours a night)',
  morning_pricks: 'Morning finger-pricks (a week)', log_dinners: 'Log dinners (nights a week)', morning_glucose: 'Morning glucose at or under',
  after_meal_glucose: 'Glucose after meals at or under (finger-pricks tagged after a meal)', hba1c: 'HbA1c at or under', weight: 'Target weight (kg)', custom: 'Their own goal'};
const GLUCOSE_GOALS = new Set(['morning_glucose', 'after_meal_glucose']);

/** Each goal with this week's progress, worked out by the same code as Insights. */
async function goalsFor(db: SupabaseClient, uid: string, now: number, inp: Omit<Parameters<typeof goalProgress>[1], 'weight' | 'hba1c'>) {
  const {data} = await db.from('goals').select('id, kind, target, unit, source, doctor_name, note, text, set_on, review_on, ends_on').eq('user_id', uid).order('created_at');
  const goals = ((data ?? []) as Goal[]).map(g => ({...g, target: g.target == null ? null : Number(g.target)}));
  if (!goals.length) return [];
  const [{data: w}, {data: a1c}] = await Promise.all([
    db.from('body_measurements').select('weight_kg, measured_at').eq('user_id', uid).not('weight_kg', 'is', null).order('measured_at', {ascending: false}).limit(1),
    db.from('lab_results').select('value, unit, collected_on').eq('user_id', uid).eq('test_key', 'hba1c').not('value', 'is', null).order('collected_on', {ascending: false}).limit(5),
  ]);
  const weight = w?.[0] ? {kg: Number(w[0].weight_kg), at: sydneyDay(Date.parse(w[0].measured_at))} : null;
  const a1cUnit = (u: string | null) => (u?.includes('%') ? '%' : u?.toLowerCase().includes('mmol') ? 'mmol/mol' : null);
  return goals.flatMap(g => {
    const r = ((a1c ?? []) as {value: number; unit: string | null; collected_on: string}[]).find(x => a1cUnit(x.unit) === g.unit);
    const w = challengeWindow(g, now, sydneyMidnight);
    if (w?.finished && now - w.to > 7 * DAY) return []; // challenges that ended over a week ago
    const p = goalProgress(g, {...inp, ...(w ? {from: w.from, to: w.to} : {}), weight, hba1c: r ? {value: Number(r.value), unit: r.unit, on: r.collected_on} : null}, sydneyHour, sydneyDay);
    const glucose = GLUCOSE_GOALS.has(g.kind);
    return [{
      goal: w ? `Challenge: ${GOAL_TITLES[g.kind]}` : GOAL_TITLES[g.kind],
      challenge: w ? {day: w.day, of_days: w.days, ends_on: g.ends_on, finished: w.finished} : undefined, ...(g.kind === 'custom' ? {in_their_words: g.text} : glucose ? {target_mmol: g.target} : {target: g.target, unit: g.unit ?? undefined}),
      set_by: g.source === 'doctor' ? `their doctor${g.doctor_name ? ` (${g.doctor_name})` : ''}` : 'themselves',
      note: g.note ?? undefined, next_check: g.review_on ?? undefined,
      [w ? 'so_far' : 'this_week']: g.kind === 'custom' ? undefined : {
        met: p.met, out_of: p.of, based_on: p.basis ?? undefined,
        ...(glucose ? {average_mmol: p.value} : g.kind === 'sleep' ? {average_sleep_minutes: p.value} : g.kind === 'steps' ? {average_steps: p.value} : g.kind === 'hba1c' || g.kind === 'weight' ? {latest: p.value, latest_on: p.at} : {}),
      },
    }];
  });
}
