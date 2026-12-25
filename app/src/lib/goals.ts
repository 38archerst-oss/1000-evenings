/**
 * Goals: what each kind means, its limits, loading and saving, and the words for its progress. The app suggests only
 * habit goals (with a starting number); glucose, HbA1c and weight targets are typed in by the person, from their doctor
 * or their own choice, and every one says who set it. Progress is counted in glucoseMetrics.ts (goalProgress), the
 * same as the coach and the weekly report.
 */
import {supabase} from './supabase';
import type {ChallengeWindow, Goal, GoalKind, GoalProgress} from './glucoseMetrics';
import {fmtLevel} from './units';
import type {Unit} from './meter';
import {PREVIEW} from './previewData';

export type {Goal, GoalKind, GoalProgress};

export type GoalDef = {
  kind: GoalKind; title: string; group: 'habit' | 'number' | 'own';
  /** What the target counts, after the number: "nights a week". */
  per: string; help: string;
  /** A few words for the suggestion tile: "5 nights a week". */
  short: string;
  /** Starting number, only for habits. Numbers from a doctor never get one. */
  start?: number; min?: number; max?: number; step?: number;
};

export const GOAL_DEFS: GoalDef[] = [
  {kind: 'walk_after_dinner', group: 'habit', short: '5 nights a week', title: 'Walk after dinner', per: 'nights a week', start: 5, min: 1, max: 7, step: 1,
    help: 'A walk logged within an hour of dinner, from Health Connect or your watch.'},
  {kind: 'steps', group: 'habit', short: '7,000 a day', title: 'Steps', per: 'steps a day', start: 7000, min: 1000, max: 30000, step: 500,
    help: 'Counted on each day your phone or watch sends steps.'},
  {kind: 'sleep', group: 'habit', short: '7 hours a night', title: 'Sleep', per: 'hours a night', start: 7, min: 4, max: 11, step: 0.5,
    help: 'From your phone or watch through Health Connect.'},
  {kind: 'morning_pricks', group: 'habit', short: '3 mornings a week', title: 'Morning finger-pricks', per: 'a week', start: 3, min: 1, max: 14, step: 1,
    help: 'Readings tagged fasting, or taken 4 to 10 am.'},
  {kind: 'log_dinners', group: 'habit', short: '5 nights a week', title: 'Log your dinners', per: 'nights a week', start: 5, min: 1, max: 7, step: 1,
    help: 'A photo of your plate on the Log tab.'},
  {kind: 'morning_glucose', group: 'number', short: 'Your doctor\'s number', title: 'Morning glucose', per: 'or under',
    help: 'Your first morning finger-prick each day, or your sensor from 5 to 7 am when there isn\'t one.'},
  {kind: 'after_meal_glucose', group: 'number', short: 'From finger-pricks', title: 'Glucose after meals', per: 'or under',
    help: 'Finger-pricks you tagged "after a meal".'},
  {kind: 'hba1c', group: 'number', short: 'From blood tests', title: 'HbA1c', per: 'or under', help: 'Your latest blood test result, beside this target.'},
  {kind: 'weight', group: 'number', short: 'Your target', title: 'Weight', per: 'kg', min: 30, max: 250, step: 0.1, help: 'Your latest weigh-in or scan, beside this target.'},
  {kind: 'custom', group: 'own', short: 'In your own words', title: 'Your own goal', per: '', help: 'Anything else, in your words: something your doctor said, or a goal of your own.'},
];
export const defOf = (k: GoalKind) => GOAL_DEFS.find(d => d.kind === k)!;

/** Short challenges: a habit goal with an end date. Only kinds that count nights or mornings. */
export type ChallengeDef = {id: string; kind: GoalKind; target: number; days: number; title: string; help: string; name: string; short: string};
export const CHALLENGES: ChallengeDef[] = [
  {id: 'walk7', name: 'Walk after dinner', short: '5 of 7 nights', kind: 'walk_after_dinner', target: 5, days: 7, title: 'Walk after dinner on 5 of the next 7 nights', help: 'Even 10 minutes counts. Your phone or watch logs the walk.'},
  {id: 'walk14', name: 'Walk after dinner', short: '10 of 14 nights', kind: 'walk_after_dinner', target: 10, days: 14, title: 'Walk after dinner on 10 of the next 14 nights', help: 'Two weeks is long enough to see the difference on your curves.'},
  {id: 'dinners7', name: 'Log every dinner', short: '7 nights', kind: 'log_dinners', target: 7, days: 7, title: 'Log every dinner for a week', help: 'A photo of your plate each night, so your rises can be compared.'},
  {id: 'pricks7', name: 'Morning finger-prick', short: '5 of 7 days', kind: 'morning_pricks', target: 5, days: 7, title: 'A morning finger-prick on 5 of the next 7 days', help: 'Before breakfast, so your mornings can be compared.'},
];
const NOUN: Partial<Record<GoalKind, string>> = {walk_after_dinner: 'nights walked after dinner', log_dinners: 'dinners logged', morning_pricks: 'morning finger-pricks'};
export const isChallenge = (g: Pick<Goal, 'ends_on'>) => !!g.ends_on;

/** Limits for glucose targets (stored in mmol/L) and HbA1c, so a typo doesn't become a goal. */
export const GLUCOSE_LIMITS = {min: 3.9, max: 15};
export const HBA1C_LIMITS: Record<string, {min: number; max: number; step: number}> = {'%': {min: 4, max: 12, step: 0.1}, 'mmol/mol': {min: 20, max: 110, step: 1}};

// The browser preview keeps goals in memory, starting with a few samples.
let previewGoals: Goal[] = [
  {id: 'p1', kind: 'walk_after_dinner', target: 5, unit: null, source: 'me', doctor_name: null, note: null, text: null, set_on: '2026-12-01', review_on: null},
  {id: 'p2', kind: 'morning_glucose', target: 6.5, unit: 'mmol/L', source: 'doctor', doctor_name: 'Dr Perera', note: 'Check fasting a few mornings a week.', text: null, set_on: '2026-12-01', review_on: null},
  {id: 'p3', kind: 'hba1c', target: 6, unit: '%', source: 'doctor', doctor_name: 'Dr Perera', note: null, text: null, set_on: '2026-12-01', review_on: '2027-03-01'},
  {id: 'p4', kind: 'custom', target: null, unit: null, source: 'doctor', doctor_name: null, note: null, text: 'Half the rice, more dhal and vegetables', set_on: '2026-12-01', review_on: null},
];

export async function loadGoals(uid: string): Promise<Goal[]> {
  if (PREVIEW) return [...previewGoals];
  const {data, error} = await supabase.from('goals').select('id, kind, target, unit, source, doctor_name, note, text, set_on, review_on, ends_on')
    .eq('user_id', uid).order('created_at');
  if (error) throw new Error(error.message);
  const order = (g: Goal) => GOAL_DEFS.findIndex(d => d.kind === g.kind);
  return ((data as Goal[]) ?? []).map(g => ({...g, target: g.target == null ? null : Number(g.target)})).sort((a, b) => order(a) - order(b));
}

export type GoalDraft = Omit<Goal, 'id' | 'set_on'> & {id?: string; set_on?: string};

export async function saveGoal(uid: string, d: GoalDraft) {
  if (PREVIEW) {
    if (!d.id && d.kind !== 'custom' && !d.ends_on && previewGoals.some(g => g.kind === d.kind && !g.ends_on)) throw new Error('You already have that goal. Tap it to change it.');
    const g = {...d, id: d.id ?? crypto.randomUUID(), set_on: new Date().toLocaleDateString('en-CA')} as Goal;
    previewGoals = d.id ? previewGoals.map(x => (x.id === d.id ? g : x)) : [...previewGoals, g];
    return;
  }
  const row = {kind: d.kind, target: d.kind === 'custom' ? null : d.target, unit: d.unit, source: d.source,
    doctor_name: d.source === 'doctor' ? d.doctor_name?.trim().slice(0, 80) || null : null, note: d.note?.trim().slice(0, 500) || null,
    text: d.kind === 'custom' ? d.text?.trim().slice(0, 200) || null : null, review_on: d.review_on || null, updated_at: new Date().toISOString(),
    ...(d.ends_on ? {ends_on: d.ends_on, set_on: d.set_on ?? new Date().toLocaleDateString('en-CA')} : {})};
  const {error} = d.id
    ? await supabase.from('goals').update(row).eq('id', d.id)
    : await supabase.from('goals').insert({...row, user_id: uid});
  if (error) throw new Error(error.code === '23505' ? 'You already have that goal. Tap it to change it.' : `The goal could not be saved: ${error.message}`);
}

export async function deleteGoal(id: string) {
  if (PREVIEW) { previewGoals = previewGoals.filter(g => g.id !== id); return; }
  const {error} = await supabase.from('goals').delete().eq('id', id);
  if (error) throw new Error(`The goal could not be removed: ${error.message}`);
}

/** A challenge's title on lists: "Challenge: walk after dinner". */
export const challengeTitle = (g: Goal) => `Challenge: ${defOf(g.kind).title.toLowerCase()}`;

/** Where a challenge stands: "Day 3 of 7. 2 of 5 nights walked after dinner so far." */
export function challengeText(g: Goal, p: GoalProgress, w: ChallengeWindow): {line: string; figure: string} {
  const met = p.met ?? 0, target = g.target ?? 0, noun = NOUN[g.kind] ?? '';
  if (w.finished) return {line: met >= target ? `Finished ${shortDate(g.ends_on!)}: ${met} ${noun}. You did it.` : `Finished ${shortDate(g.ends_on!)}: ${met} of ${target} ${noun}.`, figure: `${met} of ${target}`};
  const left = Math.max(0, target - met);
  return {line: `Day ${w.day} of ${w.days}. ${met} of ${target} ${noun} so far${left ? `, ${left} to go` : ', target reached'}.`, figure: `${met} of ${target}`};
}

const hm = (min: number) => `${Math.floor(min / 60)} h ${Math.round(min % 60)} min`;
const shortDate = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString('en-AU', {day: 'numeric', month: 'short'});

/** "Your doctor's goal (Dr Perera)" or "Your goal". */
export const setBy = (g: Goal) => (g.source === 'doctor' ? `Your doctor's goal${g.doctor_name ? ` (${g.doctor_name})` : ''}` : 'Your goal');

/** The target in words: "5 nights a week", "7,000 steps a day", "6.5 mmol/L or under". */
export function targetText(g: Goal, unit: Unit): string {
  const t = g.target;
  if (g.ends_on && t != null) return `${t} ${NOUN[g.kind] ?? ''} by ${shortDate(g.ends_on)}`;
  if (g.kind === 'custom' || t == null) return g.text ?? '';
  switch (g.kind) {
    case 'steps': return `${t.toLocaleString('en-AU')} steps a day`;
    case 'morning_glucose': case 'after_meal_glucose': return `${fmtLevel(t, unit)} ${unit} or under`;
    case 'hba1c': return `${t}${g.unit === '%' ? '%' : ` ${g.unit ?? ''}`} or under`;
    case 'weight': return `${t} kg`;
    default: return `${t} ${defOf(g.kind).per}`;
  }
}

/** One line of progress for this week, and a short figure for the end of the row. Counts only, no judgement. */
export function progressText(g: Goal, p: GoalProgress, unit: Unit): {line: string; figure: string} {
  const of = p.of ?? 0, met = p.met ?? 0;
  switch (g.kind) {
    case 'walk_after_dinner': return {line: `Walked after ${met} dinner${met === 1 ? '' : 's'} this week, aiming for ${of}`, figure: `${met} of ${of}`};
    case 'log_dinners': return {line: `Logged ${met} dinner${met === 1 ? '' : 's'} this week, aiming for ${of}`, figure: `${met} of ${of}`};
    case 'morning_pricks': return {line: `${met} morning finger-prick${met === 1 ? '' : 's'} this week, aiming for ${of}`, figure: `${met} of ${of}`};
    case 'steps':
      return of ? {line: `${met} of ${of} days reached ${g.target!.toLocaleString('en-AU')} steps. Average ${p.value!.toLocaleString('en-AU')} a day.`, figure: `${met} of ${of}`}
        : {line: 'No steps have come in this week.', figure: '–'};
    case 'sleep':
      return of ? {line: `${met} of ${of} nights reached ${g.target} hours. Average ${hm(p.value!)}.`, figure: `${met} of ${of}`}
        : {line: 'No sleep has come in this week.', figure: '–'};
    case 'morning_glucose':
      return of ? {line: `${met} of ${of} mornings at or under ${fmtLevel(g.target!, unit)} (${p.basis === 'sensor' ? 'sensor, 5 to 7 am' : 'finger-pricks'}). Average ${fmtLevel(p.value!, unit)} ${unit}.`, figure: `${met} of ${of}`}
        : {line: 'No morning readings this week. A fasting finger-prick, or your sensor, will show here.', figure: '–'};
    case 'after_meal_glucose':
      return of ? {line: `${met} of ${of} after-meal finger-pricks at or under ${fmtLevel(g.target!, unit)}. Average ${fmtLevel(p.value!, unit)} ${unit}.`, figure: `${met} of ${of}`}
        : {line: 'No finger-pricks tagged "after a meal" this week.', figure: '–'};
    case 'hba1c':
      return p.value != null ? {line: `Latest result ${p.value}${g.unit === '%' ? '%' : ` ${g.unit ?? ''}`}, ${shortDate(p.at!)}.${g.review_on ? ` Next test ${shortDate(g.review_on)}.` : ''}`, figure: `${p.value}`}
        : {line: `No HbA1c result added yet.${g.review_on ? ` Next test ${shortDate(g.review_on)}.` : ''}`, figure: '–'};
    case 'weight':
      return p.value != null ? {line: `Latest ${p.value.toFixed(1)} kg, ${shortDate(p.at!)}.`, figure: `${p.value.toFixed(1)} kg`}
        : {line: 'No weigh-ins yet. A smart scale or a weight added on Me will show here.', figure: '–'};
    default:
      return {line: g.note ?? '', figure: ''};
  }
}
