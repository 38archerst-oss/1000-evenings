// Body measurements and blood test results for the coach: the latest of each with the one before, so it can talk
// about change over time. Only what the person entered or their scale sent; never interpreted here.
import type {SupabaseClient} from 'npm:@supabase/supabase-js@2.121.0';

type Body = {measured_at: string; source: string; weight_kg: number | null; body_fat_pct: number | null; fat_mass_kg: number | null;
  lean_mass_kg: number | null; visceral_fat_g: number | null; regions: Record<string, number | null> | null; provider: string | null};
type Lab = {collected_on: string; test_key: string | null; name: string; value: number | null; value_text: string | null; unit: string | null;
  ref_low: number | null; ref_high: number | null; ref_text: string | null; flag: string | null};

const day = (iso: string) => iso.slice(0, 10);
const num = (v: unknown) => (v == null ? null : Number(v));

export async function healthStory(db: SupabaseClient, uid: string) {
  const [{data: body}, {data: labs}] = await Promise.all([
    db.from('body_measurements').select('measured_at, source, weight_kg, body_fat_pct, fat_mass_kg, lean_mass_kg, visceral_fat_g, regions, provider')
      .eq('user_id', uid).order('measured_at', {ascending: false}).limit(400),
    db.from('lab_results').select('collected_on, test_key, name, value, value_text, unit, ref_low, ref_high, ref_text, flag')
      .eq('user_id', uid).order('collected_on', {ascending: false}).limit(1000),
  ]);
  const rows = (body ?? []) as Body[];
  const weights = rows.filter(r => r.weight_kg != null);
  const latest = weights[0];
  const monthAgo = latest && (weights.find(w => Date.parse(latest.measured_at) - Date.parse(w.measured_at) >= 28 * 864e5) ?? weights[1]);
  // Every weigh-in or scan (any source), newest first, with the changes from the first one worked out here.
  const KEYS = ['weight_kg', 'body_fat_pct', 'fat_mass_kg', 'lean_mass_kg'] as const;
  const measured = rows.filter(r => KEYS.some(k => r[k] != null));
  const entry = (r: Body) => ({date: day(r.measured_at), from: r.source === 'dexa' ? 'DEXA scan' : r.source === 'health_connect' ? 'scale via Health Connect' : 'entered',
    note: r.provider || undefined, weight_kg: num(r.weight_kg), body_fat_percent: num(r.body_fat_pct), fat_mass_kg: num(r.fat_mass_kg), lean_mass_kg: num(r.lean_mass_kg)});
  const change = (a: Body, b: Body) => Object.fromEntries(KEYS.flatMap(k => a[k] != null && b[k] != null
    ? [[k === 'body_fat_pct' ? 'body_fat_percent' : k, Math.round((Number(a[k]) - Number(b[k])) * 10) / 10]] : []));
  const first = measured[measured.length - 1];
  const trend = measured.length ? {
    count: measured.length, first: entry(first), latest: entry(measured[0]),
    change_since_first: measured.length > 1 ? change(measured[0], first) : null,
    change_since_previous: measured.length > 1 ? change(measured[0], measured[1]) : null,
    recent_newest_first: measured.slice(0, 8).map(entry),
  } : null;
  const scans = rows.filter(r => r.source === 'dexa').slice(0, 2).map(s => ({
    date: day(s.measured_at), weight_kg: num(s.weight_kg), body_fat_percent: num(s.body_fat_pct), fat_mass_kg: num(s.fat_mass_kg),
    lean_mass_kg: num(s.lean_mass_kg), visceral_fat_g: num(s.visceral_fat_g), belly_android_fat_percent: num(s.regions?.android_fat_pct ?? null),
  }));
  // Each test: its latest two results, grouped by standard key (or printed name) and unit.
  const by = new Map<string, Lab[]>();
  for (const l of (labs ?? []) as Lab[]) {
    const k = `${l.test_key ?? l.name.toLowerCase()}|${l.unit ?? ''}`;
    if ((by.get(k)?.length ?? 0) < 2) by.set(k, [...(by.get(k) ?? []), l]);
  }
  const tests = [...by.values()].map(([a, b]) => ({
    test: a.name, latest: {date: a.collected_on, result: a.value ?? a.value_text, unit: a.unit},
    lab_range: a.ref_text || (a.ref_low != null || a.ref_high != null ? `${a.ref_low ?? ''}-${a.ref_high ?? ''}` : null),
    lab_marked: a.flag === 'H' || a.flag === 'HH' ? 'high' : a.flag === 'L' || a.flag === 'LL' ? 'low' : null,
    previous: b ? {date: b.collected_on, result: b.value ?? b.value_text} : null,
  }));
  return {
    weight: latest ? {latest_kg: num(latest.weight_kg), date: day(latest.measured_at),
      change_kg: monthAgo ? Math.round((Number(latest.weight_kg) - Number(monthAgo.weight_kg)) * 10) / 10 : null, since: monthAgo ? day(monthAgo.measured_at) : null} : null,
    weigh_ins_and_scans: trend,
    dexa_scans_newest_first: scans,
    blood_tests: tests.slice(0, 40),
  };
}
