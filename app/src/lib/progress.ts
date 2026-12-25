/**
 * The path of 1000 evenings: an evening counts when the person logged dinner, or walked or worked out after 5 pm.
 * Progress only ever grows: a missed evening never takes anything away. Streaks are gentle ("5 of the last 7"),
 * never "days in a row". Glucose numbers play no part, so nobody is rewarded for skipping or hiding a meal.
 */
import {isDinner} from './glucoseMetrics';

export const MILESTONES = [1, 7, 14, 30, 50, 100, 150, 200, 365, 500, 750, 1000];
const DAY = 864e5;

export type EveningInputs = {meals: {t: number; mealType: string | null}[]; walks: {t: number}[]};

/** Local dates (YYYY-MM-DD) that count as evenings. */
export function eveningDays(inp: EveningInputs, hourOf: (t: number) => number, dayOf: (t: number) => string): Set<string> {
  const days = new Set<string>();
  for (const m of inp.meals) if (isDinner(m, hourOf)) days.add(dayOf(m.t));
  for (const w of inp.walks) if (hourOf(w.t) >= 17 && hourOf(w.t) < 23) days.add(dayOf(w.t));
  return days;
}

export type EveningStats = {
  total: number;
  /** The last n evenings, oldest first: did each count? */
  recent: {day: string; done: boolean}[];
  last7: number;
  /** The milestone ahead, and how many evenings to go. Null after 1000. */
  next: {at: number; left: number} | null;
  /** Milestones reached, with the date each was reached. */
  reached: {at: number; day: string}[];
  /** A milestone reached today or yesterday, to celebrate. */
  fresh: number | null;
};

export function eveningStats(days: Set<string>, now: number, dayOf: (t: number) => string, n = 14): EveningStats {
  const sorted = [...days].filter(d => d <= dayOf(now)).sort();
  const recent = Array.from({length: n}, (_, i) => { const day = dayOf(now - (n - 1 - i) * DAY); return {day, done: days.has(day)}; });
  const total = sorted.length;
  const reached = MILESTONES.filter(m => m <= total).map(m => ({at: m, day: sorted[m - 1]}));
  const nextAt = MILESTONES.find(m => m > total);
  const recentDays = new Set([dayOf(now), dayOf(now - DAY)]);
  const last = reached[reached.length - 1];
  return {
    total, recent, last7: recent.slice(-7).filter(r => r.done).length,
    next: nextAt ? {at: nextAt, left: nextAt - total} : null, reached,
    fresh: last && recentDays.has(last.day) ? last.at : null,
  };
}

/** A warm line for where they are on the path. Never mentions missed evenings. */
export function pathMessage(s: EveningStats): string {
  if (s.fresh === 1) return 'Your first evening on the path. Every dinner you log or walk you take adds a leaf.';
  if (s.fresh) return `You've reached ${s.fresh} evenings. That's a real habit forming.`;
  if (!s.total) return 'Log tonight\'s dinner or take an evening walk to light your first leaf.';
  if (s.next) return `${s.next.left} more to reach ${s.next.at} evenings.`;
  return 'A thousand evenings. Thank you for walking the whole path.';
}
