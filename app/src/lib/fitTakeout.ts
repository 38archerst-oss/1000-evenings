/**
 * Reads daily steps from a Google Takeout export of Google Fit (takeout.google.com, choose Fit).
 *
 * Takeout puts one summary file in the zip: "Fit/Daily activity metrics/Daily activity metrics.csv"
 * (older exports: "Fit/Daily Aggregations/Daily Summaries.csv"), one row per day with a "Date" column
 * and a "Step count" column. The person can choose the whole zip or that one CSV.
 *
 * Only steps are taken. Takeout's calories include the body's resting burn, so they don't match the
 * "active calories" the app keeps from Health Connect, and are left out.
 */
import {parseCsv} from './clarityCsv';
import {listZip, readZipEntry} from './zip';

export type FitDay = {day: string; steps: number};
export type FitParse = {days: FitDay[]; error?: string};

const SUMMARY_FILE = /(^|\/)(Daily activity metrics|Daily Summaries)\.csv$/i;

export async function readFitTakeout(file: File): Promise<FitParse> {
  const isZip = /\.zip$/i.test(file.name) || file.type === 'application/zip' || file.type === 'application/x-zip-compressed';
  if (!isZip) return parseFitSummary(await file.text());
  let entries;
  try { entries = await listZip(file); } catch (e) { return {days: [], error: e instanceof Error ? e.message : String(e)}; }
  const summary = entries.find(e => SUMMARY_FILE.test(e.name));
  if (!summary) {
    return {days: [], error: entries.some(e => /(^|\/)Fit\//i.test(e.name))
      ? 'This Takeout has Google Fit files but no daily summary. Export Fit again with all data types ticked.'
      : 'No Google Fit data in this zip. In Google Takeout, choose Fit and export again.'};
  }
  return parseFitSummary(new TextDecoder().decode(await readZipEntry(file, summary)));
}

export function parseFitSummary(text: string): FitParse {
  const rows = parseCsv(text.replace(/^\uFEFF/, ''));
  if (rows.length < 2) return {days: [], error: 'The Google Fit summary is empty.'};
  const header = rows[0].map(h => h.trim());
  const iDate = header.findIndex(h => /^date$/i.test(h));
  const iSteps = header.findIndex(h => /^step count$/i.test(h));
  if (iDate < 0 || iSteps < 0) {
    return {days: [], error: 'This doesn’t look like a Google Fit daily summary. If your Google account isn’t in English, switch Takeout to English and export again.'};
  }
  const days: FitDay[] = [];
  for (const r of rows.slice(1)) {
    const day = (r[iDate] ?? '').trim();
    const steps = Number((r[iSteps] ?? '').trim());
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(steps) || steps <= 0) continue;
    days.push({day, steps: Math.round(steps)});
  }
  days.sort((a, b) => a.day.localeCompare(b.day));
  return {days};
}
