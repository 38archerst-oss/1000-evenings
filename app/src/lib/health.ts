/**
 * Body measurements (DEXA scans, scales, typed in) and blood test results: types, report photos, the AI report reader,
 * and saving. Both are private to the person (no family sharing yet). Report photos go to the private report-photos bucket.
 */
import {supabase} from './supabase';

export type BodyRegions = {arms_fat_pct: number | null; legs_fat_pct: number | null; trunk_fat_pct: number | null; android_fat_pct: number | null; gynoid_fat_pct: number | null};
export type BodyBone = {total_bmd: number | null; t_score: number | null; z_score: number | null};
export type BodyRead = {
  scan_date: string; provider: string; weight_kg: number | null; body_fat_pct: number | null; fat_mass_kg: number | null; lean_mass_kg: number | null;
  visceral_fat_g: number | null; visceral_fat_area_cm2: number | null; regions: BodyRegions; bone: BodyBone; notes: string; confidence: 'low' | 'medium' | 'high';
};
export type BodyRow = {
  id: string; measured_at: string; source: 'dexa' | 'health_connect' | 'manual'; weight_kg: number | null; body_fat_pct: number | null;
  fat_mass_kg: number | null; lean_mass_kg: number | null; visceral_fat_g: number | null; visceral_fat_area_cm2: number | null;
  regions: Partial<BodyRegions>; bone: Partial<BodyBone>; provider: string | null; photo_paths: string[];
};

export type LabResultRead = {
  name: string; test_key: string; value: number | null; value_text: string; unit: string; ref_low: number | null; ref_high: number | null;
  ref_text: string; flag: 'H' | 'L' | 'HH' | 'LL' | 'none'; photo: number;
};
export type LabsRead = {collected_on: string; lab: string; results: LabResultRead[]; notes: string; confidence: 'low' | 'medium' | 'high'};
export type LabResultRow = {
  id: string; report_id: string; collected_on: string; test_key: string | null; name: string; value: number | null; value_text: string | null;
  unit: string | null; ref_low: number | null; ref_high: number | null; ref_text: string | null; flag: string | null;
};
export type LabReportRow = {id: string; collected_on: string; lab: string | null; photo_paths: string[]};

/** Plain names for the common tests, used when a report's own name is long or odd. */
export const TEST_NAMES: Record<string, string> = {
  hba1c: 'HbA1c', fasting_glucose: 'Fasting glucose', random_glucose: 'Glucose (random)', fasting_insulin: 'Fasting insulin',
  total_cholesterol: 'Total cholesterol', ldl: 'LDL cholesterol', hdl: 'HDL cholesterol', non_hdl: 'Non-HDL cholesterol',
  triglycerides: 'Triglycerides', chol_hdl_ratio: 'Cholesterol/HDL ratio', alt: 'ALT (liver)', ast: 'AST (liver)', ggt: 'GGT (liver)',
  alp: 'ALP', bilirubin: 'Bilirubin', albumin: 'Albumin', creatinine: 'Creatinine (kidney)', egfr: 'eGFR (kidney)', urea: 'Urea',
  uric_acid: 'Uric acid', sodium: 'Sodium', potassium: 'Potassium', uacr: 'Urine albumin/creatinine', tsh: 'TSH (thyroid)',
  vitamin_d: 'Vitamin D', b12: 'Vitamin B12', folate: 'Folate', ferritin: 'Ferritin', iron: 'Iron', haemoglobin: 'Haemoglobin',
  wcc: 'White cell count', platelets: 'Platelets', crp: 'CRP (inflammation)',
};
/** Tests shown first: the ones most tied to blood sugar and heart health. */
export const KEY_TESTS = ['hba1c', 'fasting_glucose', 'fasting_insulin', 'triglycerides', 'hdl', 'ldl', 'total_cholesterol', 'alt', 'egfr', 'uacr'];

export async function uploadReportPhoto(uid: string, batch: string, n: number, blob: Blob): Promise<string> {
  const path = `${uid}/${batch}/${n}.jpg`;
  const {error} = await supabase.storage.from('report-photos').upload(path, blob, {contentType: 'image/jpeg', upsert: true});
  if (error) throw new Error(`The photo could not be uploaded: ${error.message}`);
  return path;
}

export async function readReport<K extends 'body' | 'labs'>(kind: K, paths: string[]): Promise<K extends 'body' ? BodyRead : LabsRead> {
  const {data, error} = await supabase.functions.invoke('read-report', {body: {kind, paths}});
  if (error) {
    let message = error.message;
    try { message = (await (error as {context?: Response}).context?.json())?.error ?? message; } catch { /* not JSON */ }
    throw new Error(message);
  }
  return (data as {read: never}).read;
}

/** A body measurement as the form holds it. Kilograms and percent. */
export type BodyDraft = {
  date: string; weight_kg: number | null; body_fat_pct: number | null; fat_mass_kg: number | null; lean_mass_kg: number | null;
  visceral_fat_g: number | null; visceral_fat_area_cm2: number | null; regions: Partial<BodyRegions>; bone: Partial<BodyBone>; provider: string;
};

export async function saveBody(uid: string, d: BodyDraft, o: {source: 'dexa' | 'manual'; photoPaths: string[]; read: BodyRead | null; id?: string}) {
  const row = {
    // The date chosen, at the current clock time, so two entries on one day don't collide.
    user_id: uid, measured_at: new Date(`${d.date}T${new Date().toTimeString().slice(0, 8)}`).toISOString(), source: o.source,
    weight_kg: d.weight_kg, body_fat_pct: d.body_fat_pct, fat_mass_kg: d.fat_mass_kg, lean_mass_kg: d.lean_mass_kg,
    visceral_fat_g: d.visceral_fat_g, visceral_fat_area_cm2: d.visceral_fat_area_cm2, regions: d.regions, bone: d.bone,
    provider: d.provider.trim() || null, photo_paths: o.photoPaths, ...(o.id ? {} : {ai_read: o.read}),
  };
  const {error} = o.id ? await supabase.from('body_measurements').update(row).eq('id', o.id) : await supabase.from('body_measurements').insert(row);
  if (error) throw new Error(`The scan could not be saved: ${error.message}`);
}

export type LabDraft = {name: string; test_key: string; value: number | null; value_text: string; unit: string; ref_low: number | null; ref_high: number | null; ref_text: string; flag: string};

export async function saveLabReport(uid: string, r: {collected_on: string; lab: string; results: LabDraft[]; photoPaths: string[]; read: LabsRead | null}) {
  const {data, error} = await supabase.from('lab_reports').insert({user_id: uid, collected_on: r.collected_on, lab: r.lab.trim() || null,
    photo_paths: r.photoPaths, ai_read: r.read}).select('id').single();
  if (error) throw new Error(`The report could not be saved: ${error.message}`);
  const rows = r.results.filter(x => x.name.trim() && (x.value != null || x.value_text.trim())).map(x => ({
    report_id: data.id, user_id: uid, collected_on: r.collected_on, test_key: x.test_key && x.test_key !== 'other' ? x.test_key : null,
    name: x.name.trim().slice(0, 120), value: x.value, value_text: x.value == null ? x.value_text.trim() || null : null, unit: x.unit.trim() || null,
    ref_low: x.ref_low, ref_high: x.ref_high, ref_text: x.ref_text.trim() || null, flag: ['H', 'L', 'HH', 'LL'].includes(x.flag) ? x.flag : null,
  }));
  if (rows.length) {
    const {error: e2} = await supabase.from('lab_results').insert(rows);
    if (e2) { await supabase.from('lab_reports').delete().eq('id', data.id); throw new Error(`The results could not be saved: ${e2.message}`); }
  }
  return rows.length;
}

export async function loadBody(uid: string): Promise<BodyRow[]> {
  const {data} = await supabase.from('body_measurements').select('id, measured_at, source, weight_kg, body_fat_pct, fat_mass_kg, lean_mass_kg, visceral_fat_g, visceral_fat_area_cm2, regions, bone, provider, photo_paths')
    .eq('user_id', uid).order('measured_at', {ascending: false}).limit(400);
  return ((data as BodyRow[]) ?? []).map(r => ({...r, weight_kg: num(r.weight_kg), body_fat_pct: num(r.body_fat_pct), fat_mass_kg: num(r.fat_mass_kg),
    lean_mass_kg: num(r.lean_mass_kg), visceral_fat_g: num(r.visceral_fat_g), visceral_fat_area_cm2: num(r.visceral_fat_area_cm2)}));
}

export async function loadLabs(uid: string): Promise<{reports: LabReportRow[]; results: LabResultRow[]}> {
  const [{data: reports}, {data: results}] = await Promise.all([
    supabase.from('lab_reports').select('id, collected_on, lab, photo_paths').eq('user_id', uid).order('collected_on', {ascending: false}),
    supabase.from('lab_results').select('id, report_id, collected_on, test_key, name, value, value_text, unit, ref_low, ref_high, ref_text, flag')
      .eq('user_id', uid).order('collected_on', {ascending: false}).limit(2000),
  ]);
  return {reports: (reports as LabReportRow[]) ?? [],
    results: ((results as LabResultRow[]) ?? []).map(r => ({...r, value: num(r.value), ref_low: num(r.ref_low), ref_high: num(r.ref_high)}))};
}

const num = (v: unknown) => (v == null ? null : Number(v));

/** One test over time (newest first), grouped by its standard key, or by its printed name and unit for anything else. */
export type TestSeries = {key: string; label: string; unit: string | null; results: LabResultRow[]};
export function groupTests(results: LabResultRow[]): TestSeries[] {
  const by = new Map<string, TestSeries>();
  for (const r of results) {
    const k = `${r.test_key ?? r.name.toLowerCase()}|${r.unit ?? ''}`;
    const s = by.get(k) ?? {key: k, label: (r.test_key && TEST_NAMES[r.test_key]) || r.name, unit: r.unit, results: []};
    s.results.push(r); by.set(k, s);
  }
  const rank = (s: TestSeries) => { const i = KEY_TESTS.indexOf(s.key.split('|')[0]); return i < 0 ? 99 : i; };
  return [...by.values()].sort((a, b) => rank(a) - rank(b) || a.label.localeCompare(b.label));
}

/** "3.0–5.5", "under 5.5", "over 1.0", or the lab's own text. */
export function rangeText(r: {ref_low: number | null; ref_high: number | null; ref_text: string | null}): string {
  if (r.ref_low != null && r.ref_high != null) return `${r.ref_low}–${r.ref_high}`;
  if (r.ref_high != null) return `under ${r.ref_high}`;
  if (r.ref_low != null) return `over ${r.ref_low}`;
  return r.ref_text ?? '';
}

/** Where a result sits against the lab's own range: the lab's mark if it gave one, else from the printed range. */
export function rangeSide(r: {value: number | null; ref_low: number | null; ref_high: number | null; flag: string | null}): 'above' | 'below' | 'within' | null {
  if (r.flag?.startsWith('H')) return 'above';
  if (r.flag?.startsWith('L')) return 'below';
  if (r.value == null || (r.ref_low == null && r.ref_high == null)) return null;
  if (r.ref_high != null && r.value > r.ref_high) return 'above';
  if (r.ref_low != null && r.value < r.ref_low) return 'below';
  return 'within';
}
