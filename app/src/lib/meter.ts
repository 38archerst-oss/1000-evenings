/** Finger-prick meter readings: units, meter photos, the read-meter function, and saving. Fields: tools/meters/meters.md. */
import type {ISODateTimeString} from '@astryxdesign/core/DateTimeInput';
import {supabase} from './supabase';

export type Unit = 'mmol/L' | 'mg/dL';
export type Marker = 'before_meal' | 'after_meal' | 'fasting' | 'bedtime' | 'other' | 'none';
export const MGDL_PER_MMOL = 18.016;
export const toMmol = (v: number, u: Unit) => (u === 'mg/dL' ? v / MGDL_PER_MMOL : v);
export const fromMmol = (v: number, u: Unit) => (u === 'mg/dL' ? v * MGDL_PER_MMOL : v);

export const MARKERS: {value: Marker; label: string}[] = [
  {value: 'none', label: 'Not marked'}, {value: 'before_meal', label: 'Before a meal'}, {value: 'after_meal', label: 'After a meal'},
  {value: 'fasting', label: 'Fasting'}, {value: 'bedtime', label: 'Bedtime'}, {value: 'other', label: 'Other'},
];

export type MeterRead = {
  readings: {glucose_value: number | null; unit: Unit | 'unknown'; hi_lo: 'HI' | 'LO' | 'none'; ketone_mmol: number | null; date: string; time: string;
    meal_marker: Marker; is_control_solution: boolean; range_indicator: string; tags: string[]; photo: number}[];
  averages: {days: number; glucose_value: number; unit: Unit | 'unknown'; readings: number | null; meal_marker: 'before_meal' | 'after_meal' | 'all'}[];
  warnings: string[]; meter: {brand: string; model: string}; insulin_shown: boolean; confidence: 'low' | 'medium' | 'high';
};

export type Draft = {
  include: boolean; value: number | null; unit: Unit; hiLo: 'HI' | 'LO' | 'none'; ketone: number | null; when: ISODateTimeString;
  marker: Marker; control: boolean; rangeIndicator: string; tags: string[]; screenTime: string; fromPhoto: number | null;
};

export async function uploadMeterPhoto(uid: string, batch: string, n: number, blob: Blob): Promise<string> {
  const path = `${uid}/${batch}/${n}.jpg`;
  const {error} = await supabase.storage.from('meter-photos').upload(path, blob, {contentType: 'image/jpeg', upsert: true});
  if (error) throw new Error(`The photo could not be uploaded: ${error.message}`);
  return path;
}

export async function readMeterPhotos(paths: string[]): Promise<MeterRead> {
  const {data, error} = await supabase.functions.invoke('read-meter', {body: {paths}});
  if (error) {
    let message = error.message;
    try { message = (await (error as {context?: Response}).context?.json())?.error ?? message; } catch { /* not JSON */ }
    throw new Error(message);
  }
  return (data as {read: MeterRead}).read;
}

type SaveDraft = Omit<Draft, 'when'> & {when: Date};

/** Saves the readings: full detail in meter_readings, and the glucose on the curve (glucose_readings) unless it's a control check. */
export async function saveMeterReadings(uid: string, drafts: SaveDraft[], o: {photoPaths: string[]; note: string; read: MeterRead | null; meter?: {brand: string; model: string}}) {
  let saved = 0;
  for (const d of drafts) {
    const mmol = d.value != null && d.hiLo === 'none' ? Math.round(toMmol(d.value, d.unit) * 10) / 10 : null;
    const {data, error} = await supabase.from('meter_readings').insert({
      user_id: uid, measured_at: d.when.toISOString(), glucose_mmol: mmol, entered_value: d.hiLo === 'none' ? d.value : null, entered_unit: d.unit,
      out_of_range: d.hiLo === 'none' ? null : d.hiLo, ketone_mmol: d.ketone, meal_marker: d.marker === 'none' ? null : d.marker,
      is_control_solution: d.control, range_indicator: d.rangeIndicator || null, tags: d.tags,
      meter_brand: o.meter?.brand || null, meter_model: o.meter?.model || null, screen_time: d.screenTime || null,
      note: o.note.trim() || null, photo_paths: d.fromPhoto && o.photoPaths[d.fromPhoto - 1] ? [o.photoPaths[d.fromPhoto - 1]] : o.photoPaths,
      ai_read: o.read && d.fromPhoto ? {photo: d.fromPhoto, confidence: o.read.confidence, meter: o.read.meter} : null,
    }).select('id').single();
    if (error) throw new Error(`A reading could not be saved: ${error.message}`);
    if (mmol != null && !d.control) {
      const {error: e2} = await supabase.from('glucose_readings').upsert({
        user_id: uid, measured_at: d.when.toISOString(), mmol, source: 'fingerprick', is_delayed: false, meter_reading_id: data.id,
      }, {onConflict: 'user_id,source,measured_at'});
      if (e2) throw new Error(`A reading could not be added to your curve: ${e2.message}`);
    }
    saved++;
  }
  return saved;
}

export async function saveMeterAverages(uid: string, read: MeterRead, photoPaths: string[]) {
  const rows = read.averages.filter(a => a.days > 0 && a.glucose_value > 0).map(a => ({
    user_id: uid, days: a.days, glucose_mmol: Math.round(toMmol(a.glucose_value, a.unit === 'unknown' ? 'mmol/L' : a.unit) * 10) / 10,
    readings: a.readings, meal_marker: a.meal_marker, meter_brand: read.meter.brand || null, photo_paths: photoPaths,
  }));
  if (rows.length) await supabase.from('meter_averages').insert(rows);
}
