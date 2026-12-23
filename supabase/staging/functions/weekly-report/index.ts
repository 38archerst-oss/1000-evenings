// The Sunday report. For each person, works out last week's numbers from the database, then asks Claude to put them
// into a few plain sentences and one idea for next week. The numbers are stored with the words; the model never
// invents a number, it only describes the ones it is given.
//   POST with header x-cron-secret   → every person with data in the last 7 days (Sunday 7 pm Sydney, pg_cron)
//   POST (signed in)                 → just the caller, now (at most 3 a day; for testing and "write it now")
// Secrets: ANTHROPIC_API_KEY. Deployed with verify_jwt off; both paths are checked here.
import Anthropic from 'npm:@anthropic-ai/sdk@1.18.0';
import type {SupabaseClient} from 'npm:@supabase/supabase-js@2.121.0';
import {admin, cors, json, userFrom} from '../_shared/http.ts';
import {exerciseResponse, mealResponse, oneSource, overlaps, rankFoods, summarise, type Reading} from '../_shared/glucose_metrics.ts';

const MODEL = 'claude-sonnet-5-5';
const DAY = 864e5;
const MANUAL_PER_DAY = 3;
const TZ = 'Australia/Sydney';

const SYSTEM = `You write a short weekly note for a person using 1000 Evenings, a blood sugar wellness app for South Asian and vegetarian families in Australia.
You are given this week's numbers, worked out by the app from their own CGM readings, logged meals, steps and sleep, plus last week's for comparison.

Write:
- summary: 3 or 4 short sentences, under 90 words, in plain, warm Australian English. Say what went well first, then the meals that rose most, then anything notable about walks, steps or sleep. Use only numbers given to you, rounded as given, in mmol/L.
- focus: one small, specific thing to try next week, under 25 words, built from their own data (for example a walk after the dinner that rose most, dhal or vegetables before the rice, or a swap they already eat on other days). Start with a verb. Do not start with "Try".

Rules you never break:
- Compare the person only with their own earlier numbers, never with other people.
- No diagnosis: never say or suggest they have, or are at risk of, diabetes or pre-diabetes.
- Nothing about medicine or insulin: no doses, timing, starting or stopping.
- Don't set or judge clinical targets. Time at 3.9-10 mmol/L is a description, not a score.
- If the numbers show readings below 3.9 or above 15 mmol/L, add once, plainly: "If you feel unwell, check with a finger-prick and follow the plan from your doctor; in an emergency call 000."
- If there is too little data for a point, say so briefly instead of guessing.
- No emojis, no exclamation marks.`;

const SCHEMA = {
  type: 'object',
  properties: {summary: {type: 'string'}, focus: {type: 'string'}},
  required: ['summary', 'focus'],
  additionalProperties: false,
};

const sydneyDay = (t: number) => new Intl.DateTimeFormat('en-CA', {timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit'}).format(t);
const sydneyLabel = (iso: string) => new Intl.DateTimeFormat('en-AU', {timeZone: TZ, weekday: 'short', hour: 'numeric', minute: '2-digit'}).format(Date.parse(iso));

async function readings(db: SupabaseClient, uid: string, from: number): Promise<Reading[]> {
  const out: Reading[] = [];
  for (let page = 0; page < 20; page++) {
    const {data, error} = await db.from('glucose_readings').select('measured_at, mmol, source').eq('user_id', uid)
      .gte('measured_at', new Date(from).toISOString()).order('measured_at').range(page * 1000, page * 1000 + 999);
    if (error) throw error;
    out.push(...((data as Reading[]) ?? []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

/** Everything the report says, as numbers. Also stored with the report. */
async function weekNumbers(db: SupabaseClient, uid: string, end: number) {
  const start = end - 7 * DAY, prevStart = end - 14 * DAY;
  const series = oneSource(await readings(db, uid, prevStart));
  const [{data: meals}, {data: workouts}, {data: activity}] = await Promise.all([
    db.from('meals').select('id, eaten_at, meal_type, items, carbs_g').eq('user_id', uid).gte('eaten_at', new Date(prevStart).toISOString()).order('eaten_at'),
    db.from('workouts').select('start_at, end_at, workout_type').eq('user_id', uid).gte('start_at', new Date(prevStart).toISOString()),
    db.from('activity_daily').select('day, source, steps, sleep_minutes').eq('user_id', uid).gte('day', sydneyDay(prevStart)),
  ]);
  const thisWeek = series.filter(p => p.t >= start && p.t < end), lastWeek = series.filter(p => p.t >= prevStart && p.t < start);
  const ms = ((meals ?? []) as {id: string; eaten_at: string; meal_type: string | null; items: {name: string}[]; carbs_g: number | null}[])
    .filter(m => Date.parse(m.eaten_at) >= start && Date.parse(m.eaten_at) < end)
    .map(m => {
      const t = Date.parse(m.eaten_at);
      return {...m, response: mealResponse(series, t), overlapped: overlaps(m.eaten_at, meals ?? []),
        walkedAfter: (workouts ?? []).some(w => { const s = Date.parse(w.start_at); return s >= t && s - t <= 3600e3; })};
    });
  const clean = ms.filter(m => m.response && !m.overlapped);
  const byRise = [...clean].sort((a, b) => b.response!.rise - a.response!.rise);
  const describe = (m: typeof clean[number]) => ({when: sydneyLabel(m.eaten_at), meal: m.meal_type, foods: (m.items ?? []).map(i => i.name),
    carbs_g: m.carbs_g, rise_mmol: m.response!.rise, minutes_to_peak: m.response!.minutesToPeak, walked_after: m.walkedAfter});
  const med = (xs: number[]) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b), k = s.length >> 1; return Math.round((s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2) * 10) / 10; };
  const acts = (activity ?? []) as {day: string; source: string; steps: number | null; sleep_minutes: number | null}[];
  const perDay = (lo: number, hi: number, k: 'steps' | 'sleep_minutes') => {
    const days = new Map<string, number>();
    for (const a of acts) if (a.day >= sydneyDay(lo) && a.day < sydneyDay(hi) && a[k] != null && (a.source === 'health_connect' || !days.has(a.day))) days.set(a.day, a[k]!);
    const v = [...days.values()].filter(x => x > 0);
    return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null;
  };
  const ws = ((workouts ?? []) as {start_at: string; end_at: string; workout_type: string}[]).filter(w => Date.parse(w.start_at) >= start && Date.parse(w.start_at) < end);
  return {
    week: {from: sydneyDay(start), to: sydneyDay(end - 1)},
    glucose_this_week: summarise(thisWeek), glucose_last_week: summarise(lastWeek),
    lowest_reading: thisWeek.length ? Math.min(...thisWeek.map(p => p.mmol)) : null,
    highest_reading: thisWeek.length ? Math.max(...thisWeek.map(p => p.mmol)) : null,
    meals_logged: ms.length, meals_with_full_glucose: clean.length,
    biggest_rises: byRise.slice(0, 3).map(describe), smallest_rises: byRise.slice(-2).reverse().map(describe),
    foods_ranked: rankFoods(clean as never, 2).slice(0, 6).map(f => ({food: f.name, meals: f.meals, median_rise_mmol: f.medianRise})),
    median_rise_with_walk_after: med(clean.filter(m => m.walkedAfter).map(m => m.response!.rise)),
    median_rise_without_walk: med(clean.filter(m => !m.walkedAfter).map(m => m.response!.rise)),
    workouts: ws.map(w => ({when: sydneyLabel(w.start_at), type: w.workout_type,
      minutes: Math.round((Date.parse(w.end_at) - Date.parse(w.start_at)) / 60e3),
      glucose_change_mmol: exerciseResponse(series, Date.parse(w.start_at), Date.parse(w.end_at))?.change ?? null})),
    steps_a_day: perDay(start, end, 'steps'), steps_a_day_last_week: perDay(prevStart, start, 'steps'),
    sleep_minutes_a_night: perDay(start, end, 'sleep_minutes'),
  };
}

async function reportFor(db: SupabaseClient, client: Anthropic, uid: string, end: number) {
  const numbers = await weekNumbers(db, uid, end);
  if (!numbers.glucose_this_week && !numbers.meals_logged && !numbers.steps_a_day) return {skipped: 'no data this week'};
  let ok = false, usage: {input_tokens?: number; output_tokens?: number; cache_read_input_tokens?: number | null} = {};
  try {
    const response = await client.beta.messages.create({
      model: MODEL, max_tokens: 2000,
      betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
      system: [{type: 'text', text: SYSTEM, cache_control: {type: 'ephemeral'}}],
      output_config: {effort: 'low', format: {type: 'json_schema', schema: SCHEMA}},
      messages: [{role: 'user', content: `This week's numbers (JSON):\n${JSON.stringify(numbers)}`}],
    });
    usage = response.usage ?? {};
    if (response.stop_reason !== 'end_turn') throw new Error(`stopped: ${response.stop_reason}`);
    const text = response.content.find((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text')?.text ?? '';
    const out = JSON.parse(text) as {summary: string; focus: string};
    const {error} = await db.from('weekly_reports').upsert({user_id: uid, week_start: numbers.week.from, week_end: numbers.week.to,
      summary: out.summary.trim(), focus: out.focus.trim() || null, numbers, model: response.model}, {onConflict: 'user_id,week_start'});
    if (error) throw error;
    ok = true;
    return {week: numbers.week, summary: out.summary};
  } finally {
    await db.from('ai_calls').insert({user_id: uid, kind: 'weekly_report', model: MODEL, prompt_version: 'weekly-v1', ok,
      input_tokens: usage.input_tokens ?? null, output_tokens: usage.output_tokens ?? null, cache_read_tokens: usage.cache_read_input_tokens ?? null});
  }
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', {headers: cors});
  if (req.method !== 'POST') return json({error: 'Method not allowed'}, 405);
  const db = admin();
  const apiKey = Deno.env.get('ANTHROPIC_API_KEY');
  if (!apiKey) return json({error: 'Weekly reports are not set up on the server yet.'}, 503);
  const client = new Anthropic({apiKey});
  const end = Date.now();

  const cron = req.headers.get('x-cron-secret');
  if (cron) {
    const {data: okSecret} = await db.rpc('check_cron_secret', {secret: cron});
    if (okSecret !== true) return json({error: 'Forbidden'}, 403);
    const since = new Date(end - 7 * DAY).toISOString();
    const [{data: g}, {data: m}, {data: a}] = await Promise.all([
      db.from('glucose_readings').select('user_id').gte('measured_at', since).limit(5000),
      db.from('meals').select('user_id').gte('eaten_at', since),
      db.from('activity_daily').select('user_id').gte('day', sydneyDay(end - 7 * DAY)),
    ]);
    const users = [...new Set([...(g ?? []), ...(m ?? []), ...(a ?? [])].map(r => r.user_id as string))];
    const results: Record<string, unknown> = {};
    for (const uid of users) {
      try { results[uid] = await reportFor(db, client, uid, end); }
      catch (e) { results[uid] = {error: e instanceof Error ? e.message : String(e)}; }
    }
    return json({users: users.length, results});
  }

  const uid = await userFrom(req);
  if (!uid) return json({error: 'Sign in first'}, 401);
  const {count} = await db.from('ai_calls').select('id', {count: 'exact', head: true}).eq('user_id', uid).eq('kind', 'weekly_report')
    .gte('created_at', new Date(end - DAY).toISOString());
  if ((count ?? 0) >= MANUAL_PER_DAY) return json({error: `You've asked for ${MANUAL_PER_DAY} reports today. The next one comes on Sunday evening.`}, 429);
  try {
    return json(await reportFor(db, client, uid, end));
  } catch (e) {
    console.error(e);
    return json({error: 'The report could not be written right now. Try again later.'}, 502);
  }
});
