/** "Send me my data" and "Delete my account and data". */
import {Capacitor} from '@capacitor/core';
import {Directory, Encoding, Filesystem} from '@capacitor/filesystem';
import {Share} from '@capacitor/share';
import {supabase} from './supabase';

async function call<T>(fn: string, body: object = {}): Promise<T> {
  const {data, error} = await supabase.functions.invoke(fn, {body});
  if (error) {
    let message = error.message;
    try { message = (await (error as {context?: Response}).context?.json())?.error ?? message; } catch { /* not JSON */ }
    throw new Error(message);
  }
  return data as T;
}

type Export = {tables: Record<string, Record<string, unknown>[]>; photos: unknown[]};

/** A spreadsheet-friendly copy of the glucose readings (the JSON file has everything). */
function glucoseCsv(rows: Record<string, unknown>[]): string {
  const cols = ['measured_at', 'mmol', 'source', 'trend', 'is_delayed'];
  const cell = (v: unknown) => (v == null ? '' : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  return [cols.join(','), ...rows.map(r => cols.map(c => cell(r[c])).join(','))].join('\n');
}

/** Gathers everything on the server, writes it as files, and opens the share sheet (save to Drive, email, etc). */
export async function exportMyData(): Promise<{files: number; readings: number; photos: number}> {
  const data = await call<Export>('export-data');
  const day = new Date().toISOString().slice(0, 10);
  const files = [
    {name: `1000-evenings-data-${day}.json`, text: JSON.stringify(data, null, 2)},
    {name: `1000-evenings-glucose-${day}.csv`, text: glucoseCsv(data.tables.glucose_readings ?? [])},
  ];
  const counts = {files: files.length, readings: (data.tables.glucose_readings ?? []).length, photos: data.photos.length};
  if (Capacitor.isNativePlatform()) {
    const uris = [];
    for (const f of files) {
      const r = await Filesystem.writeFile({path: f.name, data: f.text, directory: Directory.Cache, encoding: Encoding.UTF8});
      uris.push(r.uri);
    }
    await Share.share({title: 'My 1000 Evenings data', files: uris});
  } else {
    for (const f of files) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([f.text], {type: f.name.endsWith('.json') ? 'application/json' : 'text/csv'}));
      a.download = f.name; a.click(); URL.revokeObjectURL(a.href);
    }
  }
  return counts;
}

export async function deleteMyAccount(): Promise<void> {
  await call('delete-account', {confirm: 'DELETE'});
  await supabase.auth.signOut();
}
