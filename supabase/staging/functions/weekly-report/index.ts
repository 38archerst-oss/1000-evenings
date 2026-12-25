// The Sunday report. For each person, works out last week's numbers from the database, then asks Claude to put them
// into a few plain sentences and one idea for next week. The numbers are stored with the words; the model never
// invents a number, it only describes the ones it is given.
//   POST with header x-cron-secret   → every person with data in the last 7 days (Sunday 7 pm Sydney, pg_cron)
//   POST (signed in)                 → just the caller, now (at most 3 a day; for testing and "write it now")
// Secrets: ANTHROPIC_API_KEY. Deployed with verify_jwt off; both paths are checked here.
import Anthropic from 'npm:@anthropic-ai/sdk@1.18.0';
import type {SupabaseClient} from 'npm:@supabase/supabase-js@2.121.0';
import {admin, cors, json, userFrom} from '../_shared/http.ts';
import {sydneyDay, weekNumbers} from '../_shared/week_numbers.ts';
import {inUnit, unitOf} from '../_shared/units.ts';

const MODEL = 'claude-sonnet-5-5';
const DAY = 864e5;
const MANUAL_PER_DAY = 3;

const SYSTEM = `You write a short weekly note for a person using 1000 Evenings, a blood sugar wellness app for South Asian and vegetarian families in Australia.
You are given this week's numbers, worked out by the app from their own CGM readings, logged meals, steps and sleep, plus last week's for comparison.

Write:
- summary: 3 to 5 short sentences, under 100 words, in plain, warm Australian English. If they have goals, open with how the week went against them (one sentence, counts as given in this_week, for example "You walked after 4 of the 5 dinners you aimed for."). For a challenge (goal name starts with "Challenge:"), use so_far and say how many days are left, or that it's finished. Then say what went well, then the meals that rose most, then anything notable about walks, steps or sleep, then finger-pricks if there were any. Use only numbers given to you, rounded as given, in their unit (glucose_unit: mmol/L or mg/dL; never convert). Write thousands with a comma (4,596 steps).
- focus: one small, specific thing to try next week, under 25 words, built from their own data, and tied to one of their habit goals when they have one (for example a walk after the dinner that rose most, dhal or vegetables before the rice, or a swap they already eat on other days). Start with a verb. Do not start with "Try".

Finger-pricks (finger_pricks) are kept apart from the sensor (CGM). If there were any, add one sentence:
- With at least 3 compared with the sensor: how many, the usual gap (usual_gap_mmol) and whether the sensor read higher or lower on average (sensor_minus_finger_average_mmol; under 0.3 mmol/L or 5 mg/dL either way is "about the same"). Say once that a sensor reads the fluid under the skin and runs 5 to 15 minutes behind blood, so some gap is normal.
- With fewer: just how many and their range.
- If there is no sensor data this week (glucose_this_week is null), describe the finger-pricks instead (how many, lowest and highest, and the "marked" meal times when given), and don't describe curves, rises or time in range.
- Never tell them to calibrate, to trust one over the other, or to act on a difference.

Rules you never break:
- Compare the person only with their own earlier numbers, never with other people.
- No diagnosis: never say or suggest they have, or are at risk of, diabetes or pre-diabetes.
- Nothing about medicine or insulin: no doses, timing, starting or stopping.
- Don't set or judge clinical targets. Goals with a glucose, HbA1c or weight number were set by them or their doctor (set_by): say only how many readings were at or under it, never whether that is good or bad, and never suggest a different number. Time at 3.9-10 mmol/L (70-180 mg/dL; in39to10) is a description, not a score.
- If the numbers show readings below 3.9 or above 15 mmol/L (70 or 270 mg/dL), add once, plainly: "If you feel unwell, check with a finger-prick and follow the plan from your doctor; in an emergency call 000."
- If there is too little data for a point, say so briefly instead of guessing.
- No emojis, no exclamation marks.`;

const SCHEMA = {
  type: 'object',
  properties: {summary: {type: 'string'}, focus: {type: 'string'}},
  required: ['summary', 'focus'],
  additionalProperties: false,
};

async function reportFor(db: SupabaseClient, client: Anthropic, uid: string, end: number) {
  const numbers = await weekNumbers(db, uid, end);
  if (!numbers.glucose_this_week && !numbers.finger_pricks && !numbers.meals_logged && !numbers.steps_a_day) return {skipped: 'no data this week'};
  let ok = false, usage: {input_tokens?: number; output_tokens?: number; cache_read_input_tokens?: number | null} = {};
  try {
    const response = await client.beta.messages.create({
      model: MODEL, max_tokens: 2000,
      betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
      system: [{type: 'text', text: SYSTEM, cache_control: {type: 'ephemeral'}}],
      output_config: {effort: 'low', format: {type: 'json_schema', schema: SCHEMA}},
      messages: [{role: 'user', content: `This week's numbers (JSON):\n${JSON.stringify(inUnit(numbers, await unitOf(db, uid)))}`}],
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
    await db.from('ai_calls').insert({user_id: uid, kind: 'weekly_report', model: MODEL, prompt_version: 'weekly-v5', ok,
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
