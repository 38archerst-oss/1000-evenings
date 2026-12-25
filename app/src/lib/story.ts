/**
 * "Bring in what another AI knows": a summary pasted from ChatGPT, Gemini or similar is sorted by the read-story
 * function into goals, coach notes, weigh-ins and blood tests. The person ticks what to keep; this saves the ticked items
 * through the same tables as the rest of the app, so the coach, Insights and the weekly report all see them.
 */
import {supabase} from './supabase';
import {PREVIEW} from './previewData';
import {loadGoals, saveGoal, type GoalDraft} from './goals';
import {loadNotes, NOTES_MAX, saveNote} from './coachNotes';
import {saveBody, saveLabReport} from './health';
import type {GoalKind} from './glucoseMetrics';

export type StoryGoal = {kind: GoalKind; target: number | null; unit: string; text: string; set_by: 'me' | 'doctor' | 'unclear'; note: string};
export type StoryBody = {date: string; weight_kg: number | null; body_fat_pct: number | null; fat_mass_kg: number | null; lean_mass_kg: number | null; source: 'dexa' | 'scale'; label: string};
export type StoryLab = {date: string; name: string; test_key: string; value: number | null; value_text: string; unit: string};
export type StoryRead = {goals: StoryGoal[]; notes: string[]; body: StoryBody[]; labs: StoryLab[]; left_out: string[]; summary: string};

/** What to paste into the other AI so its answer comes back in a shape this app can sort well. */
export const ASK_OTHER_AI = `Please write a summary of everything you know about my health and habits, for my blood sugar app. Include:
- my goals, and who set each one (me, or my doctor or dietitian)
- blood test results, each with its date, number and unit
- weight and body scans (DEXA, InBody, home scales), each with its date
- my exercise routine, how and when I eat, foods I eat often or avoid, and any eating rules I follow
Use plain text and dates as YYYY-MM-DD. Only facts about me, no advice.`;

export async function readStory(text: string): Promise<StoryRead> {
  if (PREVIEW) {
    await new Promise(r => setTimeout(r, 600));
    return {
      summary: 'Found 2 goals, 3 notes, 2 weigh-ins and 2 blood test results.',
      goals: [
        {kind: 'custom', target: null, unit: '', text: 'Lose belly and liver fat while keeping my muscle', set_by: 'me', note: ''},
        {kind: 'hba1c', target: 6.5, unit: '%', text: '', set_by: 'unclear', note: 'Within 12 weeks'},
      ],
      notes: ['I do strength training three mornings a week, before breakfast.', 'I walk 20 minutes after dinner most nights.', 'I avoid white bread and keep rice to one cup.'],
      body: [{date: '2026-11-02', weight_kg: 85.5, body_fat_pct: 25.4, fat_mass_kg: 21.7, lean_mass_kg: 63.8, source: 'scale', label: 'InBody at the gym'},
        {date: '', weight_kg: 83.2, body_fat_pct: 24.4, fat_mass_kg: 20.3, lean_mass_kg: null, source: 'scale', label: 'Home scale'}],
      labs: [{date: '2026-10-14', name: 'HbA1c', test_key: 'hba1c', value: 7.9, value_text: '', unit: '%'},
        {date: '2026-10-14', name: 'Triglycerides', test_key: 'triglycerides', value: 2.2, value_text: '', unit: 'mmol/L'}],
      left_out: ['Itchy ankles (a symptom)', 'A supplement the other AI discussed'],
    };
  }
  const {data, error} = await supabase.functions.invoke('read-story', {body: {text}});
  if (error) {
    let message = 'The summary could not be read right now. Try again soon.';
    try { message = (await (error as {context?: Response}).context?.json())?.error ?? message; } catch { /* keep the default */ }
    throw new Error(message);
  }
  return (data as {read: StoryRead}).read;
}

/** What the person ticked, with any dates they filled in. */
export type StoryChoice = {goals: StoryGoal[]; notes: string[]; body: StoryBody[]; labs: StoryLab[]};
export type StorySaved = {goals: number; notes: number; body: number; labs: number; skipped: string[]};

export async function saveStory(uid: string, c: StoryChoice): Promise<StorySaved> {
  const out: StorySaved = {goals: 0, notes: 0, body: 0, labs: 0, skipped: []};
  const have = new Set((await loadGoals(uid)).filter(g => g.kind !== 'custom' && !g.ends_on).map(g => g.kind));
  for (const g of c.goals) {
    if (g.kind !== 'custom' && have.has(g.kind)) { out.skipped.push(`${g.kind === 'hba1c' ? 'HbA1c' : g.kind.replace(/_/g, ' ')} goal (you already have one)`); continue; }
    const d: GoalDraft = {kind: g.kind, target: g.kind === 'custom' ? null : g.target, source: g.set_by === 'doctor' ? 'doctor' : 'me',
      unit: g.kind === 'hba1c' ? (g.unit.includes('mol') ? 'mmol/mol' : '%') : g.kind === 'weight' ? 'kg' : g.kind.endsWith('glucose') ? 'mmol/L' : null,
      text: g.kind === 'custom' ? g.text : null, note: g.note || null, doctor_name: null, review_on: null};
    await saveGoal(uid, d); out.goals++; have.add(g.kind);
  }
  const room = NOTES_MAX - (await loadNotes(uid)).length;
  for (const [i, t] of c.notes.entries()) {
    if (i >= room) { out.skipped.push(`${c.notes.length - room} note${c.notes.length - room === 1 ? '' : 's'} (the coach keeps up to ${NOTES_MAX})`); break; }
    await saveNote(uid, t); out.notes++;
  }
  for (const b of c.body) {
    if (PREVIEW) { out.body++; continue; }
    await saveBody(uid, {date: b.date, weight_kg: b.weight_kg, body_fat_pct: b.body_fat_pct, fat_mass_kg: b.fat_mass_kg, lean_mass_kg: b.lean_mass_kg,
      visceral_fat_g: null, visceral_fat_area_cm2: null, regions: {}, bone: {}, provider: b.label}, {source: b.source === 'dexa' ? 'dexa' : 'manual', photoPaths: [], read: null});
    out.body++;
  }
  // Blood tests from the same day become one report, like a lab sheet.
  const byDate = new Map<string, StoryLab[]>();
  for (const l of c.labs) byDate.set(l.date, [...(byDate.get(l.date) ?? []), l]);
  for (const [date, labs] of byDate) {
    if (PREVIEW) { out.labs += labs.length; continue; }
    out.labs += await saveLabReport(uid, {collected_on: date, lab: 'From your summary', photoPaths: [], read: null,
      results: labs.map(l => ({name: l.name, test_key: l.test_key, value: l.value, value_text: l.value_text, unit: l.unit, ref_low: null, ref_high: null, ref_text: '', flag: ''}))});
  }
  return out;
}
