/**
 * Meals people eat again and again: "Log a meal again" (most recent first) and "Your steadiest meals" (the ones that
 * rose least for this person, from their own sensor readings). Same foods, in any order, count as the same meal.
 */
import {fingerpricks, foodKey, median, oneSource} from './glucoseMetrics';
import {build, loadInsights, type Insights, type MealInsight} from './insightsData';
import {PREVIEW, sampleWeeks} from './previewData';

export type MealItem = {name: string; grams?: number | null; carbs_per_100g?: number | null; barcode?: string | null};
export type RepeatMeal = {
  key: string; label: string; items: MealItem[]; mealType: string | null; carbs: number | null;
  times: number; lastAt: string; risenMeals: number; medianRise: number | null;
};

const round1 = (x: number) => Math.round(x * 10) / 10;
const mealKey = (items: {name: string}[]) => items.map(i => foodKey(i.name)).filter(Boolean).sort().join('|');

/** Groups meals by their foods. The newest meal of each group gives the items, grams and carbs to log again. */
export function groupMeals(meals: MealInsight[]): RepeatMeal[] {
  const by = new Map<string, MealInsight[]>();
  for (const m of meals) {
    const k = mealKey(m.items ?? []);
    if (k) by.set(k, [...(by.get(k) ?? []), m]);
  }
  return [...by.entries()].map(([key, ms]) => {
    const newest = [...ms].sort((a, b) => Date.parse(b.eaten_at) - Date.parse(a.eaten_at))[0];
    const rises = ms.filter(m => m.response && !m.overlapped).map(m => m.response!.rise);
    return {
      key, label: (newest.items ?? []).map(i => i.name).join(', '), items: (newest.items ?? []) as MealItem[], mealType: newest.meal_type,
      carbs: newest.carbs_g, times: ms.length, lastAt: newest.eaten_at, risenMeals: rises.length,
      medianRise: rises.length ? round1(median(rises)) : null,
    };
  });
}

/** Most recent first. */
export const recentMeals = (groups: RepeatMeal[], n = 6) => [...groups].sort((a, b) => Date.parse(b.lastAt) - Date.parse(a.lastAt)).slice(0, n);

/** Lowest typical rise first, only meals measured at least twice (one curve proves little). */
export const steadiestMeals = (groups: RepeatMeal[], n = 3) =>
  groups.filter(g => g.medianRise != null && g.risenMeals >= 2).sort((a, b) => a.medianRise! - b.medianRise!).slice(0, n);

let cache: {uid: string; at: number; data: Insights} | null = null;

/** The last 8 weeks of meals with their rises. Kept for a minute so opening the meal panel twice doesn't reload. */
export async function mealHistory(uid: string, fresh = false): Promise<Insights> {
  if (!fresh && cache && cache.uid === uid && Date.now() - cache.at < 60_000) return cache.data;
  let data: Insights;
  if (PREVIEW) {
    const s = sampleWeeks();
    data = build(oneSource(s.readings.filter(r => r.source !== 'fingerprick')), s.meals, s.workouts, s.activity, fingerpricks(s.readings), s.marks, s.meterAverages);
  } else data = await loadInsights(uid);
  cache = {uid, at: Date.now(), data};
  return data;
}
