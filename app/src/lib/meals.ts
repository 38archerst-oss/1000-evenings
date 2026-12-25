/** Meal estimates from the analyse-meal function, and saving confirmed meals. */
import {supabase} from './supabase';

export type EstimateItem = {name: string; grams_low: number; grams: number; grams_high: number};
export type Estimate = {
  reference: {found: boolean; object: string; size_mm: string; size_source: 'standard' | 'user' | 'guess' | 'none'};
  items: EstimateItem[];
  calories_kcal: number; carbs_g: number; sugar_g: number; fibre_g: number; protein_g: number; fat_g: number;
  confidence: 'low' | 'medium' | 'high';
};
export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';
/** A food on the plate. Packaged foods from a barcode also carry their carbs per 100 g, so their carbs follow the grams. */
export type EditItem = {name: string; grams: number | null; carbs_per_100g?: number | null; barcode?: string | null};

export async function analyseMeal(paths: string[], note: string): Promise<{estimate: Estimate; prompt_version: string; model: string}> {
  const {data, error} = await supabase.functions.invoke('analyse-meal', {body: {paths, note}});
  if (error) {
    let message = error.message;
    try { message = (await (error as {context?: Response}).context?.json())?.error ?? message; } catch { /* not JSON */ }
    throw new Error(message);
  }
  return data;
}

/** Estimates a meal from a description ("two roti, dhal and curd"), said aloud or typed. No photo. */
export async function analyseMealText(description: string): Promise<{estimate: Estimate; prompt_version: string; model: string}> {
  const {data, error} = await supabase.functions.invoke('analyse-meal', {body: {description}});
  if (error) {
    let message = error.message;
    try { message = (await (error as {context?: Response}).context?.json())?.error ?? message; } catch { /* not JSON */ }
    throw new Error(message);
  }
  return data;
}

export function guessMealType(d: Date): MealType {
  const h = d.getHours() + d.getMinutes() / 60;
  if (h >= 5 && h < 10.5) return 'breakfast';
  if (h >= 11.5 && h < 14.5) return 'lunch';
  if (h >= 17.5 && h < 21.5) return 'dinner';
  return 'snack';
}

/**
 * Scales the AI's whole-plate totals when the person changes the grams.
 * The AI only gives totals for the plate, so a change in total grams scales every total by the same amount.
 * Rough by design; the person can type the carbs directly instead.
 */
export function scaleTotals(est: Estimate, items: EditItem[]) {
  const before = est.items.reduce((a, i) => a + (i.grams || 0), 0);
  const after = items.reduce((a, i) => a + (i.grams || 0), 0);
  const k = before > 0 ? after / before : 1;
  const r = (x: number) => Math.round(x * k);
  return {kcal: r(est.calories_kcal), carbs_g: r(est.carbs_g), sugar_g: r(est.sugar_g), fibre_g: r(est.fibre_g),
    protein_g: r(est.protein_g), fat_g: r(est.fat_g)};
}

export type SaveMeal = {
  id: string; uid: string; eatenAt: Date; mealType: MealType; photoPaths: string[]; note: string;
  items: EditItem[]; carbs_g: number | null;
  estimate?: Estimate | null; promptVersion?: string | null; model?: string | null;
};

export async function saveMeal(m: SaveMeal) {
  // Barcode foods have their own carbs; the AI's totals are scaled over the other foods only.
  const totals = m.estimate ? scaleTotals(m.estimate, m.items.filter(i => i.carbs_per_100g == null)) : null;
  const {error} = await supabase.from('meals').upsert({
    id: m.id, user_id: m.uid, eaten_at: m.eatenAt.toISOString(), meal_type: m.mealType,
    photo_paths: m.photoPaths, notes: m.note || null,
    items: m.items.filter(i => i.name.trim()).map(i => ({name: i.name.trim(), grams: i.grams,
      ...(i.carbs_per_100g != null ? {carbs_per_100g: i.carbs_per_100g} : {}), ...(i.barcode ? {barcode: i.barcode} : {})})),
    ai_estimate: m.estimate ? {...m.estimate, model: m.model} : null, prompt_version: m.promptVersion ?? null,
    kcal: totals?.kcal ?? null, carbs_g: m.carbs_g ?? totals?.carbs_g ?? null, sugar_g: totals?.sugar_g ?? null,
    fibre_g: totals?.fibre_g ?? null, protein_g: totals?.protein_g ?? null, fat_g: totals?.fat_g ?? null,
    is_confirmed: true, updated_at: new Date().toISOString(),
  });
  if (error) throw new Error(`The meal could not be saved: ${error.message}`);
}

