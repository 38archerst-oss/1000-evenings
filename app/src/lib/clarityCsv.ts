/**
 * Reads a Dexcom Clarity CSV export (Clarity → Export, "Glucose readings").
 *
 * Clarity rows carry an "Event Type"; sensor readings are "EGV". The glucose column is named
 * "Glucose Value (mmol/L)" or "Glucose Value (mg/dL)" depending on the account's units. "Low" and
 * "High" stand for readings outside the sensor's range and are saved as the sensor's limits.
 * Timestamps have no time zone: they are the phone's local time, so they are read as local time here.
 */
export type ClarityReading = {measured_at: string; mmol: number};
export type ClarityParse = {readings: ClarityReading[]; skipped: number; unit: 'mmol/L' | 'mg/dL' | null; error?: string};

const MGDL_PER_MMOL = 18.016;
const LIMITS = {mmol: {low: 2.2, high: 22.2}};

export function parseClarityCsv(text: string): ClarityParse {
  const rows = parseCsv(text.replace(/^\uFEFF/, ''));
  if (!rows.length) return {readings: [], skipped: 0, unit: null, error: 'The file is empty.'};
  const header = rows[0].map(h => h.trim());
  const col = (re: RegExp) => header.findIndex(h => re.test(h));
  const iTime = col(/^Timestamp/i);
  const iType = col(/^Event Type$/i);
  const iMmol = col(/^Glucose Value \(mmol\/L\)$/i);
  const iMgdl = col(/^Glucose Value \(mg\/dL\)$/i);
  const iValue = iMmol >= 0 ? iMmol : iMgdl;
  if (iTime < 0 || iValue < 0) {
    return {readings: [], skipped: 0, unit: null,
      error: 'This does not look like a Dexcom Clarity export. In Clarity, choose Export and download the CSV.'};
  }
  const unit = iMmol >= 0 ? 'mmol/L' : 'mg/dL';
  const seen = new Set<string>();
  const readings: ClarityReading[] = [];
  let skipped = 0;
  for (const r of rows.slice(1)) {
    if (iType >= 0 && (r[iType] ?? '').trim().toUpperCase() !== 'EGV') continue;
    const when = parseLocal((r[iTime] ?? '').trim());
    const raw = (r[iValue] ?? '').trim();
    let mmol: number | null = null;
    if (/^low$/i.test(raw)) mmol = LIMITS.mmol.low;
    else if (/^high$/i.test(raw)) mmol = LIMITS.mmol.high;
    else if (raw) {
      const v = Number(raw.replace(',', '.'));
      if (Number.isFinite(v)) mmol = unit === 'mg/dL' ? v / MGDL_PER_MMOL : v;
    }
    if (!when || mmol == null || mmol <= 0 || mmol >= 40) { skipped++; continue; }
    const iso = when.toISOString();
    if (seen.has(iso)) continue;
    seen.add(iso);
    readings.push({measured_at: iso, mmol: Math.round(mmol * 10) / 10});
  }
  readings.sort((a, b) => a.measured_at.localeCompare(b.measured_at));
  return {readings, skipped, unit};
}

/** "2026-12-20T07:35:12" or "2026-12-20 07:35:12" in local time. */
function parseLocal(s: string): Date | null {
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/);
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] ?? 0));
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Small RFC 4180 CSV reader: quoted fields, doubled quotes, commas and newlines inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some(f => f !== '')) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some(f => f !== '')) rows.push(row);
  return rows;
}
