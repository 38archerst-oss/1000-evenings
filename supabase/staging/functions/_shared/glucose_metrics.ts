// COPIED by tools/sync_shared.mjs from app/src/lib/glucoseMetrics.ts. Edit that file, then run the script.
/**
 * Glucose response maths for Insights and the weekly report. Pure functions, no imports, so the same file runs in
 * the app and in the server's weekly-report function (copied there by tools/sync_shared.mjs, checked by its test).
 *
 * Meal response: the same method as tools/cgm/analyse_meals.py and tools/cgm/coach_knowledge.md, so a person's
 * numbers can be read against the open-data findings:
 *   start   median of the 30 min before eating
 *   rise    peak in the 3 h after, minus start
 *   time to peak, time back to within 0.5 mmol/L of start (after the peak), area above start over 2 h
 * A meal needs 3 readings before and most of the 3 hours after (70%), or it gets no numbers.
 */
export type Point = {t: number; mmol: number}; // t = epoch ms
export type Reading = {measured_at: string; mmol: number; source: string};

export type MealResponse = {
  start: number; peak: number; rise: number; minutesToPeak: number; minutesToReturn: number | null; area2h: number; readings: number;
};
export type ExerciseResponse = {start: number; lowest: number; atEnd: number; hourAfter: number | null; change: number};
export type Summary = {readings: number; mean: number; sd: number; cv: number; in39to10: number; in39to78: number; below39: number; above10: number};

const MIN = 60_000;
const round = (x: number, d = 1) => Math.round(x * 10 ** d) / 10 ** d;

export function median(xs: number[]): number {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** When readings come from several routes, keep the route with the most readings so curves aren't doubled. */
export function oneSource(rows: Reading[], order = ['dexcom_api', 'health_connect', 'clarity_csv', 'fingerprick']): Point[] {
  const counts = new Map<string, number>();
  rows.forEach(r => counts.set(r.source, (counts.get(r.source) ?? 0) + 1));
  const best = [...counts.entries()].filter(([s]) => s !== 'fingerprick' || counts.size === 1)
    .sort((a, b) => b[1] - a[1] || order.indexOf(a[0]) - order.indexOf(b[0]))[0]?.[0];
  return rows.filter(r => r.source === best).map(r => ({t: Date.parse(r.measured_at), mmol: Number(r.mmol)})).sort((a, b) => a.t - b.t);
}

/**
 * Finger-prick readings, kept apart from the sensor curve. The same reading entered twice (typed into the app and also
 * sent by a meter's own app through Health Connect) counts once: within 3 minutes and 0.2 mmol/L of each other.
 */
export function fingerpricks(rows: Reading[]): Point[] {
  const pts = rows.filter(r => r.source === 'fingerprick').map(r => ({t: Date.parse(r.measured_at), mmol: Number(r.mmol)})).sort((a, b) => a.t - b.t);
  const out: Point[] = [];
  for (const p of pts) {
    if (out.some(q => Math.abs(p.t - q.t) <= 3 * MIN && Math.abs(p.mmol - q.mmol) < 0.2)) continue;
    out.push(p);
  }
  return out;
}

/** One finger-prick next to what the sensor read at the same moment. diff = sensor − finger (positive: sensor higher). */
export type FingerCheck = {t: number; finger: number; sensor: number; diff: number};
export type FingerSummary = {count: number; meanDiff: number; meanAbsDiff: number; meanAbsPct: number};

/**
 * The sensor's value at each finger-prick, read off the curve between the readings either side (both within 15 min).
 * Finger-pricks with no sensor reading close by are left out.
 */
export function compareFingerpricks(cgm: Point[], fingers: Point[]): FingerCheck[] {
  const out: FingerCheck[] = [];
  for (const f of fingers) {
    const j = cgm.findIndex(p => p.t >= f.t);
    if (j < 0) continue;
    const b = cgm[j], a = cgm[j - 1] ?? b;
    if (b.t - f.t > 15 * MIN || f.t - a.t > 15 * MIN) continue;
    const sensor = b.t === a.t ? b.mmol : a.mmol + ((b.mmol - a.mmol) * (f.t - a.t)) / (b.t - a.t);
    out.push({t: f.t, finger: round(f.mmol), sensor: round(sensor), diff: round(sensor - f.mmol)});
  }
  return out;
}

/** How far apart sensor and finger-prick usually are. meanAbsPct is the average gap as a share of the finger-prick. */
export function fingerSummary(checks: FingerCheck[]): FingerSummary | null {
  if (!checks.length) return null;
  const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
  return {count: checks.length, meanDiff: round(mean(checks.map(c => c.diff))), meanAbsDiff: round(mean(checks.map(c => Math.abs(c.diff)))),
    meanAbsPct: Math.round(mean(checks.map(c => (100 * Math.abs(c.diff)) / c.finger)))};
}

/** Typical minutes between readings (5 for Dexcom, 1 for Libre, 15 for some others). */
export function stepMinutes(series: Point[]): number {
  if (series.length < 3) return 5;
  const gaps: number[] = [];
  for (let i = 1; i < series.length; i++) gaps.push((series[i].t - series[i - 1].t) / MIN);
  return Math.max(1, Math.round(median(gaps.filter(g => g > 0 && g < 60))) || 5);
}

export function mealResponse(series: Point[], t0: number, step = stepMinutes(series)): MealResponse | null {
  const before = series.filter(p => p.t >= t0 - 30 * MIN && p.t <= t0).map(p => p.mmol);
  const after = series.filter(p => p.t > t0 && p.t <= t0 + 180 * MIN);
  if (before.length < Math.min(3, Math.ceil(30 / step)) || after.length < 0.7 * 180 / step) return null;
  const start = median(before);
  const top = after.reduce((a, b) => (b.mmol > a.mmol ? b : a));
  // "Within 0.5" includes exactly 0.5 (the small allowance stops floating-point rounding deciding it).
  const back = after.find(p => p.t > top.t && p.mmol <= start + 0.5 + 1e-9);
  let area = 0, prev = {t: t0, mmol: start};
  for (const p of after.filter(p => p.t <= t0 + 120 * MIN)) {
    area += ((p.t - prev.t) / MIN) * (Math.max(0, p.mmol - start) + Math.max(0, prev.mmol - start)) / 2;
    prev = p;
  }
  return {start: round(start, 2), peak: round(top.mmol, 2), rise: round(top.mmol - start, 2), minutesToPeak: Math.round((top.t - t0) / MIN),
    minutesToReturn: back ? Math.round((back.t - t0) / MIN) : null, area2h: round(area, 1), readings: after.length};
}

/** Glucose around a walk or workout: level before, lowest during, at the end, and an hour later. */
export function exerciseResponse(series: Point[], startAt: number, endAt: number): ExerciseResponse | null {
  const before = series.filter(p => p.t >= startAt - 15 * MIN && p.t <= startAt).map(p => p.mmol);
  const during = series.filter(p => p.t >= startAt && p.t <= endAt);
  if (!before.length || during.length < 2) return null;
  const nearest = (t: number, within = 10 * MIN) => {
    let best: Point | null = null;
    for (const p of series) if (Math.abs(p.t - t) <= within && (!best || Math.abs(p.t - t) < Math.abs(best.t - t))) best = p;
    return best?.mmol ?? null;
  };
  const start = median(before);
  const atEnd = nearest(endAt) ?? during[during.length - 1].mmol;
  return {start: round(start), lowest: round(Math.min(...during.map(p => p.mmol))), atEnd: round(atEnd),
    hourAfter: nearest(endAt + 60 * MIN) != null ? round(nearest(endAt + 60 * MIN)!) : null, change: round(atEnd - start)};
}

/** Whole-period numbers. Time shares are by reading count, which is fair when readings are evenly spaced. */
export function summarise(series: Point[]): Summary | null {
  const v = series.map(p => p.mmol);
  if (v.length < 12) return null;
  const mean = v.reduce((a, b) => a + b, 0) / v.length;
  const sd = Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / v.length);
  const share = (f: (x: number) => boolean) => round((v.filter(f).length / v.length) * 100, 0);
  return {readings: v.length, mean: round(mean), sd: round(sd), cv: round((sd / mean) * 100, 0),
    in39to10: share(x => x >= 3.9 && x <= 10), in39to78: share(x => x >= 3.9 && x <= 7.8), below39: share(x => x < 3.9), above10: share(x => x > 10)};
}

/** "Rice (white)", "white rice" and "Rice, white" group together; portion notes with a number, like "(2 scoops)", are dropped. */
const PORTION = /\([^)]*\d[^)]*\)/g;
export function foodKey(name: string): string {
  return name.toLowerCase().replace(PORTION, ' ').replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(Boolean).sort().join(' ');
}

export type MealForRanking = {id: string; eaten_at: string; items: {name: string}[]; response: MealResponse | null; overlapped: boolean};
export type RankedFood = {key: string; name: string; meals: number; medianRise: number; minRise: number; maxRise: number};

/** Foods ordered by median rise, only from clean meals (full data, no other meal within 2 h), at least `minMeals` each. */
export function rankFoods(meals: MealForRanking[], minMeals = 2): RankedFood[] {
  const by = new Map<string, {name: string; rises: number[]}>();
  for (const m of meals) {
    if (!m.response || m.overlapped) continue;
    const seen = new Set<string>();
    for (const it of m.items ?? []) {
      const k = foodKey(it.name);
      if (!k || seen.has(k)) continue;
      seen.add(k);
      const e = by.get(k) ?? {name: it.name.replace(PORTION, '').replace(/\s+/g, ' ').trim(), rises: []};
      e.rises.push(m.response.rise);
      by.set(k, e);
    }
  }
  return [...by.entries()].filter(([, e]) => e.rises.length >= minMeals)
    .map(([key, e]) => ({key, name: e.name, meals: e.rises.length, medianRise: round(median(e.rises)), minRise: round(Math.min(...e.rises)), maxRise: round(Math.max(...e.rises))}))
    .sort((a, b) => b.medianRise - a.medianRise);
}

/** True when another meal started within 2 hours after this one (its curve is mixed with the next meal's). */
export function overlaps(eatenAt: string, all: {eaten_at: string}[]): boolean {
  const t = Date.parse(eatenAt);
  return all.some(o => { const u = Date.parse(o.eaten_at); return u > t && u - t < 120 * MIN; });
}

// ---- Trends and comparisons (Insights charts, the Compare panel, and later the coach) ----

/** The value below which a share q (0–1) of xs fall, interpolated. */
export function quantile(xs: number[], q: number): number {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b), pos = (s.length - 1) * q, lo = Math.floor(pos), hi = Math.ceil(pos);
  return s[lo] + (s[hi] - s[lo]) * (pos - lo);
}

export type DayBin = {hour: number; median: number; p25: number; p75: number; p10: number; p90: number; n: number};

/**
 * "Your typical day": every reading placed by its time of day (hourOf gives 0–24 in the person's time zone), in bins of
 * binMinutes, with the median and the middle half (p25–p75) and most (p10–p90) of the readings in each bin.
 * Bins with fewer than minPerBin readings are left out.
 */
export function typicalDay(series: Point[], hourOf: (t: number) => number, binMinutes = 30, minPerBin = 3): DayBin[] {
  const bins = new Map<number, number[]>();
  for (const p of series) {
    const b = Math.floor((hourOf(p.t) * 60) / binMinutes);
    (bins.get(b) ?? bins.set(b, []).get(b)!).push(p.mmol);
  }
  return [...bins.entries()].filter(([, v]) => v.length >= minPerBin).sort((a, b) => a[0] - b[0]).map(([b, v]) => ({
    hour: round((b * binMinutes + binMinutes / 2) / 60, 2), median: round(quantile(v, 0.5)), p25: round(quantile(v, 0.25)), p75: round(quantile(v, 0.75)),
    p10: round(quantile(v, 0.1)), p90: round(quantile(v, 0.9)), n: v.length,
  }));
}

export type DayStat = {day: string; mean: number; inRange: number; readings: number};

/** One row per day (dayOf gives the person's local date) with the average and the share at 3.9–10. Days under minReadings are left out. */
export function dailyStats(series: Point[], dayOf: (t: number) => string, minReadings = 36): DayStat[] {
  const days = new Map<string, number[]>();
  for (const p of series) { const d = dayOf(p.t); (days.get(d) ?? days.set(d, []).get(d)!).push(p.mmol); }
  return [...days.entries()].filter(([, v]) => v.length >= minReadings).sort((a, b) => a[0].localeCompare(b[0])).map(([day, v]) => ({
    day, mean: round(v.reduce((a, b) => a + b, 0) / v.length), inRange: Math.round((100 * v.filter(x => x >= 3.9 && x <= 10).length) / v.length), readings: v.length,
  }));
}

export type RiseGroup = {n: number; median: number | null};
export type RiseComparison = {a: RiseGroup; b: RiseGroup; enough: boolean; difference: number | null; needA: number; needB: number};

/** Two groups of meal rises side by side. "enough" needs minEach in each group; needA/needB say how many more are needed. */
export function compareRises(a: number[], b: number[], minEach = 3): RiseComparison {
  const g = (xs: number[]): RiseGroup => ({n: xs.length, median: xs.length ? round(median(xs)) : null});
  const A = g(a), B = g(b), enough = a.length >= minEach && b.length >= minEach;
  return {a: A, b: B, enough, difference: enough ? round(A.median! - B.median!) : null,
    needA: Math.max(0, minEach - a.length), needB: Math.max(0, minEach - b.length)};
}

export type SleepBucket = {label: string; nights: number; nextDayMean: number | null};

/** Nights grouped by how long the person slept, each with the average glucose of the day after. */
export function sleepVsNextDay(nights: {sleepMinutes: number; nextDayMean: number}[]): SleepBucket[] {
  const groups: [string, (m: number) => boolean][] = [['Under 6 h', m => m < 360], ['6 to 7 h', m => m >= 360 && m < 420], ['7 h or more', m => m >= 420]];
  return groups.map(([label, f]) => {
    const xs = nights.filter(n => f(n.sleepMinutes)).map(n => n.nextDayMean);
    return {label, nights: xs.length, nextDayMean: xs.length ? round(xs.reduce((s, x) => s + x, 0) / xs.length) : null};
  });
}

// ---- Finger-pricks on their own (Insights, the coach), so they count even without a sensor ----

/** A finger-prick with the meal tag chosen when it was saved (before_meal, after_meal, fasting, bedtime, other), if any. */
export type FingerPoint = Point & {marker: string | null};
export type FingerGroup = {key: string; label: string; n: number; mean: number};
export type FingerStats = {
  count: number; mean: number; min: number; max: number;
  /** Tagged fasting, or taken 4 to 10 am and not tagged after a meal. */
  morning: {n: number; mean: number} | null;
  byMarker: FingerGroup[]; byTime: FingerGroup[];
};

const MARKER_LABELS: [string, string][] = [['fasting', 'Fasting'], ['before_meal', 'Before a meal'], ['after_meal', 'After a meal'], ['bedtime', 'Bedtime'], ['other', 'Other']];
const TIME_LABELS: [string, string, (h: number) => boolean][] = [
  ['morning', 'Morning (4 to 11 am)', h => h >= 4 && h < 11], ['afternoon', 'Afternoon (11 am to 5 pm)', h => h >= 11 && h < 17],
  ['evening', 'Evening (5 to 10 pm)', h => h >= 17 && h < 22], ['night', 'Night (10 pm to 4 am)', h => h >= 22 || h < 4],
];

/** True for a morning reading: tagged fasting, or 4 to 10 am and not tagged after a meal. hourOf gives 0–24 local time. */
export const isMorningPrick = (p: FingerPoint, hourOf: (t: number) => number) =>
  p.marker === 'fasting' || (p.marker !== 'after_meal' && hourOf(p.t) >= 4 && hourOf(p.t) < 10);

export function fingerStats(pts: FingerPoint[], hourOf: (t: number) => number): FingerStats | null {
  if (!pts.length) return null;
  const mean = (xs: number[]) => round(xs.reduce((s, x) => s + x, 0) / xs.length);
  const group = (key: string, label: string, xs: FingerPoint[]): FingerGroup[] => (xs.length ? [{key, label, n: xs.length, mean: mean(xs.map(p => p.mmol))}] : []);
  const morning = pts.filter(p => isMorningPrick(p, hourOf));
  return {
    count: pts.length, mean: mean(pts.map(p => p.mmol)), min: round(Math.min(...pts.map(p => p.mmol))), max: round(Math.max(...pts.map(p => p.mmol))),
    morning: morning.length ? {n: morning.length, mean: mean(morning.map(p => p.mmol))} : null,
    byMarker: MARKER_LABELS.flatMap(([k, l]) => group(k, l, pts.filter(p => p.marker === k))),
    byTime: TIME_LABELS.flatMap(([k, l, f]) => group(k, l, pts.filter(p => f(hourOf(p.t))))),
  };
}

/** The first morning reading of each day (dayOf gives the local date), oldest first: a trend of waking levels. */
export function morningByDay(pts: FingerPoint[], hourOf: (t: number) => number, dayOf: (t: number) => string): {day: string; mmol: number}[] {
  const by = new Map<string, number>();
  for (const p of [...pts].sort((a, b) => a.t - b.t)) if (isMorningPrick(p, hourOf) && !by.has(dayOf(p.t))) by.set(dayOf(p.t), p.mmol);
  return [...by.entries()].map(([day, mmol]) => ({day, mmol})).sort((a, b) => a.day.localeCompare(b.day));
}

// ---- Goals ----
// Progress for each goal over one week, worked out the same way for Insights, the coach and the weekly report.
// Only counts and averages: the app never judges a glucose, HbA1c or weight number, it only places it beside the
// target the person (or their doctor) set.

export type GoalKind = 'walk_after_dinner' | 'steps' | 'sleep' | 'morning_pricks' | 'log_dinners' | 'morning_glucose' | 'after_meal_glucose' | 'hba1c' | 'weight' | 'custom';
export type Goal = {
  id: string; kind: GoalKind; target: number | null; unit: string | null; source: 'me' | 'doctor'; doctor_name: string | null;
  note: string | null; text: string | null; set_on: string; review_on: string | null;
  /** Set for a challenge: the last day (inclusive). Progress then counts from set_on to ends_on. */
  ends_on?: string | null;
};
export type GoalInputs = {
  /** The week: from (inclusive) to (exclusive), epoch ms. */
  from: number; to: number;
  meals: {t: number; mealType: string | null; walkedAfter: boolean}[];
  /** One row per local day (YYYY-MM-DD). */
  days: {day: string; steps: number | null; sleepMinutes: number | null}[];
  fingers: FingerPoint[];
  /** Sensor readings, used for morning glucose when there are no morning finger-pricks. */
  series: Point[];
  weight: {kg: number; at: string} | null;
  hba1c: {value: number; unit: string | null; on: string} | null;
};
/**
 * met of `of`: nights, days or readings that reached the goal (null for goals without a count).
 * value: the week's average (steps, sleep minutes, mmol/L) or the latest result (HbA1c, kg). basis: where it came from.
 */
export type GoalProgress = {met: number | null; of: number | null; value: number | null; at: string | null; basis: 'finger-pricks' | 'sensor' | null};

export type ChallengeWindow = {from: number; to: number; days: number; day: number; finished: boolean};

/**
 * A challenge's window: from midnight on set_on to the end of ends_on (midnightOf gives local midnight for a YYYY-MM-DD
 * date), cut off at now. day is today's day number (1-based); finished once the last day is over. Null for ongoing goals.
 */
export function challengeWindow(g: Goal, now: number, midnightOf: (day: string) => number): ChallengeWindow | null {
  if (!g.ends_on) return null;
  const from = midnightOf(g.set_on), end = midnightOf(g.ends_on) + DAY_MS;
  const days = Math.round((end - from) / DAY_MS);
  return {from, to: Math.min(now, end), days, day: Math.min(days, Math.max(1, Math.ceil((now - from) / DAY_MS))), finished: now >= end};
}
const DAY_MS = 864e5;

/** A dinner: tagged dinner, or untagged and eaten 5 to 10 pm. */
export const isDinner = (m: {t: number; mealType: string | null}, hourOf: (t: number) => number) =>
  m.mealType === 'dinner' || (!m.mealType && hourOf(m.t) >= 17 && hourOf(m.t) < 22);

export function goalProgress(g: Goal, inp: GoalInputs, hourOf: (t: number) => number, dayOf: (t: number) => string): GoalProgress {
  const none: GoalProgress = {met: null, of: null, value: null, at: null, basis: null};
  const inWeek = (t: number) => t >= inp.from && t < inp.to;
  // Steps and sleep: the 7 calendar days ending on the last day of the week (a rolling week touches 8 dates).
  const toDay = dayOf(inp.to - 1), fromDay = dayOf(inp.to - 1 - 6 * 864e5);
  const days = inp.days.filter(d => d.day >= fromDay && d.day <= toDay);
  const avg = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);
  const target = g.target ?? 0;
  const dinners = inp.meals.filter(m => inWeek(m.t) && isDinner(m, hourOf));
  const fingers = inp.fingers.filter(p => inWeek(p.t));
  switch (g.kind) {
    case 'walk_after_dinner':
      return {...none, met: new Set(dinners.filter(m => m.walkedAfter).map(m => dayOf(m.t))).size, of: target};
    case 'log_dinners':
      return {...none, met: new Set(dinners.map(m => dayOf(m.t))).size, of: target};
    case 'morning_pricks':
      return {...none, met: fingers.filter(p => isMorningPrick(p, hourOf)).length, of: target};
    case 'steps': {
      const v = days.map(d => d.steps).filter((x): x is number => x != null && x > 0);
      const a = avg(v);
      return {...none, met: v.filter(x => x >= target).length, of: v.length, value: a == null ? null : Math.round(a)};
    }
    case 'sleep': {
      const v = days.map(d => d.sleepMinutes).filter((x): x is number => x != null && x > 0);
      const a = avg(v);
      return {...none, met: v.filter(x => x >= target * 60).length, of: v.length, value: a == null ? null : Math.round(a)};
    }
    case 'morning_glucose': {
      let v = morningByDay(fingers, hourOf, dayOf).map(d => d.mmol), basis: GoalProgress['basis'] = 'finger-pricks';
      if (!v.length) {
        // Waking level from the sensor: the average from 5 to 7 am, one per day.
        const by = new Map<string, number[]>();
        for (const p of inp.series) if (inWeek(p.t) && hourOf(p.t) >= 5 && hourOf(p.t) < 7) by.set(dayOf(p.t), [...(by.get(dayOf(p.t)) ?? []), p.mmol]);
        v = [...by.values()].filter(xs => xs.length >= 3).map(xs => round(avg(xs)!));
        basis = 'sensor';
      }
      if (!v.length) return none;
      return {met: v.filter(x => x <= target).length, of: v.length, value: round(avg(v)!), at: null, basis};
    }
    case 'after_meal_glucose': {
      const v = fingers.filter(p => p.marker === 'after_meal').map(p => p.mmol);
      if (!v.length) return none;
      return {met: v.filter(x => x <= target).length, of: v.length, value: round(avg(v)!), at: null, basis: 'finger-pricks'};
    }
    case 'hba1c':
      return inp.hba1c ? {...none, value: inp.hba1c.value, at: inp.hba1c.on} : none;
    case 'weight':
      return inp.weight ? {...none, value: inp.weight.kg, at: inp.weight.at} : none;
    default:
      return none;
  }
}
