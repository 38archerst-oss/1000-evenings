// The person's glucose unit for the weekly report and the coach. The numbers are worked out in mmol/L; for someone who
// reads mg/dL they are converted here, in code, so the model never does arithmetic on them.
import type {SupabaseClient} from 'npm:@supabase/supabase-js@2.121.0';

export type GlucoseUnit = 'mmol/L' | 'mg/dL';
const MGDL_PER_MMOL = 18.016;
// Glucose levels and changes that don't end in _mmol.
const LEVEL_KEYS = new Set(['mean', 'sd', 'lowest_reading', 'highest_reading', 'median_rise_with_walk_after', 'median_rise_without_walk']);

export async function unitOf(db: SupabaseClient, uid: string): Promise<GlucoseUnit> {
  const {data} = await db.from('profiles').select('glucose_unit').eq('id', uid).maybeSingle();
  return data?.glucose_unit === 'mg/dL' ? 'mg/dL' : 'mmol/L';
}

/** A copy of the numbers in the person's unit, with glucose_unit added. For mg/dL, "_mmol" keys become "_mg_dl". */
export function inUnit<T>(numbers: T, unit: GlucoseUnit): T & {glucose_unit: GlucoseUnit} {
  const conv = (v: unknown): unknown => (typeof v === 'number' ? Math.round(v * MGDL_PER_MMOL) : v);
  const walk = (x: unknown): unknown => {
    if (Array.isArray(x)) return x.map(walk);
    if (!x || typeof x !== 'object') return x;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(x as Record<string, unknown>)) {
      if (k.endsWith('_mmol')) out[k.replace(/_mmol$/, '_mg_dl')] = conv(v);
      else if (LEVEL_KEYS.has(k)) out[k] = conv(v);
      else out[k] = walk(v);
    }
    return out;
  };
  const body = unit === 'mg/dL' ? walk(numbers) : numbers;
  return {...(body as T), glucose_unit: unit};
}
