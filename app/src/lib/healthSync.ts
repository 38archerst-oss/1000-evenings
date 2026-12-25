/**
 * Health Connect sync (Android). Reads steps, active calories, resting heart rate, sleep, workouts and
 * blood glucose from Health Connect and saves them to Supabase. Samsung Health, Google Fit and the
 * Dexcom app write to Health Connect; this app only reads.
 *
 * Every write is an upsert on the table's unique key, so syncing the same days twice is harmless.
 */
import {Capacitor} from '@capacitor/core';
import {Health, type HealthDataType, type HealthSample} from '@capgo/capacitor-health';
import {supabase} from './supabase';

export const READ_TYPES: HealthDataType[] = ['steps', 'calories', 'restingHeartRate', 'heartRate', 'sleep', 'workouts', 'bloodGlucose', 'weight', 'bodyFat'];
const FIRST_SYNC_DAYS = 30; // Health Connect allows 30 days back without the history permission.
const HISTORY_DAYS = 365; // With the past-data permission, the first sync after it is granted looks back a year.
const OVERLAP_DAYS = 2; // Re-read the last 2 days each time: watches and the Dexcom app write late.
const MGDL_PER_MMOL = 18.016;

export const isNative = () => Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';

export type Availability = {available: boolean; reason?: string};
export async function availability(): Promise<Availability> {
  if (!isNative()) return {available: false, reason: 'Health Connect works only in the Android app.'};
  try {
    const r = await Health.isAvailable();
    return {available: r.available, reason: r.available ? undefined : 'Health Connect is not installed or needs an update.'};
  } catch (e) {
    return {available: false, reason: String(e)};
  }
}

/** Opens the Health Connect permission sheet. Returns the types the person allowed. */
export async function connect(uid: string): Promise<HealthDataType[]> {
  const status = await Health.requestAuthorization({read: READ_TYPES, requestHistoryAccess: true});
  const {data: conn} = await supabase.from('connections').select('detail').eq('user_id', uid).eq('provider', 'health_connect').maybeSingle();
  const detail = (conn?.detail ?? {}) as Record<string, unknown>;
  await supabase.from('connections').upsert({
    user_id: uid, provider: 'health_connect', status: status.readAuthorized.length ? 'connected' : 'disconnected',
    detail: {...detail, allowed: status.readAuthorized, denied: status.readDenied,
      history: status.historyAccessAuthorized ?? false, historyAvailable: status.historyAccessAvailable ?? false},
    updated_at: new Date().toISOString(),
  });
  return status.readAuthorized;
}

export async function allowedTypes(): Promise<HealthDataType[]> {
  if (!isNative()) return [];
  try {
    return (await Health.checkAuthorization({read: READ_TYPES})).readAuthorized;
  } catch {
    return [];
  }
}

export type SyncResult = {days: number; glucose: number; workouts: number; weighIns: number; from: string; errors: string[]; glucoseApps: Record<string, number>};

/** Reads from Health Connect since the last sync (minus an overlap) and saves to Supabase. */
export async function sync(uid: string): Promise<SyncResult> {
  const allowed = new Set(await allowedTypes());
  const {data: conn} = await supabase.from('connections').select('last_sync_at, detail')
    .eq('user_id', uid).eq('provider', 'health_connect').maybeSingle();
  const detail = (conn?.detail ?? {}) as Record<string, unknown>;
  const now = new Date();
  // Once the past-data permission is granted, look back a year one time, then carry on from the last sync.
  const backfill = detail.history === true && detail.historyBackfilled !== true;
  const start = startOfLocalDay(backfill
    ? new Date(now.getTime() - HISTORY_DAYS * 864e5)
    : conn?.last_sync_at
      ? new Date(new Date(conn.last_sync_at).getTime() - OVERLAP_DAYS * 864e5)
      : new Date(now.getTime() - FIRST_SYNC_DAYS * 864e5));
  const range = {startDate: start.toISOString(), endDate: now.toISOString()};
  const errors: string[] = [];
  const attempt = async <T,>(label: string, fn: () => Promise<T>, fallback: T): Promise<T> => {
    try { return await fn(); } catch (e) { errors.push(`${label}: ${e instanceof Error ? e.message : String(e)}`); return fallback; }
  };

  // Daily totals. Health Connect's aggregates remove double counting between the phone and the watch.
  const days = new Map<string, {steps?: number; active_kcal?: number; resting_hr?: number; sleep_minutes?: number}>();
  const day = (k: string) => days.get(k) ?? days.set(k, {}).get(k)!;
  if (allowed.has('steps')) {
    const r = await attempt('steps', () => Health.queryAggregated({dataType: 'steps', ...range, bucket: 'day', aggregation: 'sum'}), {samples: []});
    r.samples.forEach(s => { day(localDay(s.startDate)).steps = Math.round(s.value); });
  }
  if (allowed.has('calories')) {
    const r = await attempt('calories', () => Health.queryAggregated({dataType: 'calories', ...range, bucket: 'day', aggregation: 'sum'}), {samples: []});
    r.samples.forEach(s => { day(localDay(s.startDate)).active_kcal = Math.round(s.value); });
  }
  if (allowed.has('restingHeartRate')) {
    const r = await attempt('resting heart rate', () => Health.queryAggregated({dataType: 'restingHeartRate', ...range, bucket: 'day', aggregation: 'average'}), {samples: []});
    r.samples.forEach(s => { day(localDay(s.startDate)).resting_hr = Math.round(s.value); });
  }
  if (allowed.has('sleep')) {
    // A night counts towards the day it ends on. Sleep read from 1 day earlier so the first night is whole.
    const sleepFrom = new Date(start.getTime() - 864e5).toISOString();
    const r = await attempt('sleep', () => Health.readSamples({dataType: 'sleep', startDate: sleepFrom, endDate: range.endDate, limit: 0}), {samples: []});
    r.samples.forEach(s => {
      const k = localDay(s.endDate);
      if (new Date(s.endDate) < start) return;
      day(k).sleep_minutes = (day(k).sleep_minutes ?? 0) + asleepMinutes(s);
    });
  }
  const dailyRows = [...days.entries()].map(([d, v]) => ({user_id: uid, day: d, source: 'health_connect', ...v, updated_at: now.toISOString()}));
  if (dailyRows.length) {
    const {error} = await supabase.from('activity_daily').upsert(dailyRows, {onConflict: 'user_id,day,source'});
    if (error) errors.push(`saving daily totals: ${error.message}`);
  }

  // Workouts, with average and top heart rate during each one when the watch recorded it.
  let workoutCount = 0;
  if (allowed.has('workouts')) {
    const workouts = await attempt('workouts', async () => {
      const all = [];
      let anchor: string | undefined;
      do {
        const page = await Health.queryWorkouts({...range, limit: 100, anchor});
        all.push(...page.workouts);
        anchor = page.anchor || undefined;
      } while (anchor && all.length < 3000);
      return all;
    }, []);
    const rows = [];
    for (const w of workouts) {
      let avg_hr: number | null = null, max_hr: number | null = null;
      if (allowed.has('heartRate')) {
        const hr = await attempt('workout heart rate', () => Health.readSamples({dataType: 'heartRate', startDate: w.startDate, endDate: w.endDate, limit: 0}), {samples: []});
        if (hr.samples.length) {
          avg_hr = Math.round(hr.samples.reduce((a, s) => a + s.value, 0) / hr.samples.length);
          max_hr = Math.round(Math.max(...hr.samples.map(s => s.value)));
        }
      }
      rows.push({user_id: uid, start_at: w.startDate, end_at: w.endDate, workout_type: w.workoutType,
        active_kcal: w.totalEnergyBurned != null ? Math.round(w.totalEnergyBurned) : null, avg_hr, max_hr,
        source: 'health_connect', external_id: w.platformId ?? null});
    }
    if (rows.length) {
      const {error} = await supabase.from('workouts').upsert(rows, {onConflict: 'user_id,source,start_at'});
      if (error) errors.push(`saving workouts: ${error.message}`); else workoutCount = rows.length;
    }
  }

  // Glucose written by the Dexcom app (some hours late). Saved in mmol/L.
  let glucoseCount = 0;
  let glucoseOrigins: Record<string, number> = {};
  if (allowed.has('bloodGlucose')) {
    const r = await attempt('glucose', () => Health.readSamples({dataType: 'bloodGlucose', ...range, limit: 0, ascending: true}), {samples: []});
    // Which app wrote each reading: CGM apps (Dexcom and others) make the curve; anything else, such as a meter's app
    // or a number typed into Samsung Health, is kept as a finger-prick so it doesn't break the curve.
    const origins: Record<string, number> = {};
    const rows = r.samples
      .map(s => {
        const origin = s.sourceId || s.sourceName || 'unknown';
        origins[origin] = (origins[origin] ?? 0) + 1;
        return {user_id: uid, measured_at: s.startDate, mmol: round1(s.unit === 'mg/dL' ? s.value / MGDL_PER_MMOL : s.value),
          source: isCgmApp(origin) ? 'health_connect' : 'fingerprick', is_delayed: isCgmApp(origin)};
      })
      .filter(x => x.mmol > 0 && x.mmol < 40);
    glucoseOrigins = origins;
    for (let i = 0; i < rows.length; i += 500) {
      const {error} = await supabase.from('glucose_readings').upsert(rows.slice(i, i + 500), {onConflict: 'user_id,source,measured_at', ignoreDuplicates: true});
      if (error) { errors.push(`saving glucose: ${error.message}`); break; }
      glucoseCount += Math.min(500, rows.length - i);
    }
  }

  // Weigh-ins from a smart scale (and body fat, when the scale measures it), one row per weigh-in.
  let weighIns = 0;
  if (allowed.has('weight') || allowed.has('bodyFat')) {
    const at = new Map<string, {weight_kg?: number; body_fat_pct?: number}>();
    if (allowed.has('weight')) {
      const r = await attempt('weight', () => Health.readSamples({dataType: 'weight', ...range, limit: 0}), {samples: []});
      for (const s of r.samples) if (s.value > 20 && s.value < 400) at.set(s.startDate, {...at.get(s.startDate), weight_kg: round1(s.value)});
    }
    if (allowed.has('bodyFat')) {
      const r = await attempt('body fat', () => Health.readSamples({dataType: 'bodyFat', ...range, limit: 0}), {samples: []});
      for (const s of r.samples) if (s.value > 1 && s.value < 75) at.set(s.startDate, {...at.get(s.startDate), body_fat_pct: round1(s.value)});
    }
    const rows = [...at.entries()].map(([t, v]) => ({user_id: uid, measured_at: t, source: 'health_connect', weight_kg: v.weight_kg ?? null, body_fat_pct: v.body_fat_pct ?? null}));
    for (let i = 0; i < rows.length; i += 500) {
      const {error} = await supabase.from('body_measurements').upsert(rows.slice(i, i + 500), {onConflict: 'user_id,source,measured_at'});
      if (error) { errors.push(`saving weight: ${error.message}`); break; }
      weighIns += Math.min(500, rows.length - i);
    }
  }

  await supabase.from('connections').upsert({
    user_id: uid, provider: 'health_connect', status: errors.length && !dailyRows.length ? 'error' : 'connected',
    last_sync_at: errors.length && !dailyRows.length ? conn?.last_sync_at ?? null : now.toISOString(),
    detail: {...detail, allowed: [...allowed], last: {days: dailyRows.length, glucose: glucoseCount, workouts: workoutCount, weigh_ins: weighIns, errors, glucose_apps: glucoseOrigins},
      historyBackfilled: detail.historyBackfilled === true || (backfill && !errors.length)},
    updated_at: now.toISOString(),
  });
  return {days: dailyRows.length, glucose: glucoseCount, workouts: workoutCount, weighIns, from: range.startDate, errors, glucoseApps: glucoseOrigins};
}

function asleepMinutes(s: HealthSample): number {
  if (s.hasStageData && s.stages?.length) {
    return Math.round(s.stages.filter(st => st.stage !== 'awake' && st.stage !== 'inBed').reduce((a, st) => a + st.durationMinutes, 0));
  }
  return Math.round(s.value);
}
const round1 = (x: number) => Math.round(x * 10) / 10;
const pad = (n: number) => String(n).padStart(2, '0');
/** The person's local calendar day for a timestamp, as YYYY-MM-DD. */
export function localDay(iso: string | Date): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function startOfLocalDay(d: Date) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; }

/** Apps whose glucose in Health Connect comes from a continuous sensor (package names, e.g. com.dexcom.one.plus). */
const CGM_APPS = /dexcom|freestyle|libre|abbott|sibionics|medtronic|simplera|ottai|syai|linx/i;
export const isCgmApp = (origin: string) => CGM_APPS.test(origin);
