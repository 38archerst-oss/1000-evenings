/**
 * "One thing from yesterday": a single, calm card on Today, worked out in code from the person's own numbers (no AI,
 * no cost). It picks the most useful thing it can say, in this order: yesterday's meals, walks after meals this week,
 * yesterday's morning finger-prick, yesterday's steps. With too little data it shows one evidence-based tip instead.
 * Descriptions only: it never judges a number as good or bad.
 */
import {compareRises, isMorningPrick} from './glucoseMetrics';
import type {Insights, MealInsight} from './insightsData';
import {dayOfLocal, hourOfLocal} from '../components/insights/charts';

export type DailyInsight = {title: string; text: string; kind: 'meals' | 'walks' | 'morning' | 'steps' | 'tip'};
type Fmt = {d: (mmol: number) => string; g: (mmol: number) => string; unit: string};

const TIPS = [
  'Try eating the vegetables, dhal or curry first and the rice or roti last. In studies of Indian adults, that order gave smaller rises.',
  'A 10 to 15 minute walk after your biggest meal is one of the simplest ways to soften the rise that follows.',
  'A little more protein at breakfast, such as curd, eggs or paneer, often means a steadier morning.',
  'Red or parboiled rice usually rises more slowly than polished white rice. Same curry, different rice.',
  'Muscle helps your body use glucose. Two short strength sessions a week (squats, stairs, resistance bands) count.',
  'Short sleep tends to push the next day\'s glucose up. A regular bedtime helps more than it seems.',
  'Portion matters more than rice or roti: the same amount of carbs gave about the same rise in a Delhi study.',
];

const mealName = (m: MealInsight) => (m.meal_type ? m.meal_type.charAt(0).toUpperCase() + m.meal_type.slice(1) : 'A meal');
const foods = (m: MealInsight) => (m.items ?? []).slice(0, 3).map(i => i.name.toLowerCase()).join(', ');

export function dailyInsight(data: Insights, f: Fmt, now = Date.now()): DailyInsight {
  const yesterday = dayOfLocal(now - 864e5);
  const title = 'One thing from yesterday';

  // 1. Yesterday's meals with a full curve.
  const ym = data.meals.filter(m => dayOfLocal(Date.parse(m.eaten_at)) === yesterday && m.response && !m.overlapped);
  if (ym.length >= 2) {
    const sorted = [...ym].sort((a, b) => a.response!.rise - b.response!.rise);
    const low = sorted[0], high = sorted[sorted.length - 1];
    const tip = high.walkedAfter ? 'Next time, try the vegetables or dhal first and the starch last.' : 'A 10-minute walk after it could soften the rise.';
    return {kind: 'meals', title, text: `${mealName(low)} (${foods(low)}) rose least, ${f.d(low.response!.rise)} ${f.unit}. ${mealName(high)} (${foods(high)}) rose most, ${f.d(high.response!.rise)}. ${tip}`};
  }
  if (ym.length === 1) {
    const m = ym[0];
    return {kind: 'meals', title, text: `${mealName(m)} (${foods(m)}) rose ${f.d(m.response!.rise)} ${f.unit}${m.walkedAfter ? ', with a walk after' : ''}. Log one more meal today and you can compare them.`};
  }

  // 2. Walks after meals over the last 7 days.
  const week = data.meals.filter(m => now - Date.parse(m.eaten_at) < 7 * 864e5 && m.response && !m.overlapped);
  const walk = compareRises(week.filter(m => m.walkedAfter).map(m => m.response!.rise), week.filter(m => !m.walkedAfter).map(m => m.response!.rise));
  if (walk.enough) {
    return {kind: 'walks', title: 'This week', text: `Meals with a walk after rose ${f.d(walk.a.median!)} ${f.unit} on average, and ${f.d(walk.b.median!)} without.`};
  }

  // 3. Yesterday's morning finger-prick, beside the ones before.
  const mornings = data.fingers.filter(p => isMorningPrick(p, hourOfLocal));
  const ymorning = mornings.filter(p => dayOfLocal(p.t) === yesterday);
  const before = mornings.filter(p => dayOfLocal(p.t) < yesterday && now - p.t < 15 * 864e5);
  if (ymorning.length) {
    const v = ymorning[0].mmol;
    const avg = before.length >= 2 ? before.reduce((a, p) => a + p.mmol, 0) / before.length : null;
    return {kind: 'morning', title, text: `Your morning finger-prick was ${f.g(v)} ${f.unit}${avg != null ? `, beside an average of ${f.g(avg)} over the ${before.length} mornings before` : ''}. Keep the mornings coming to see the trend.`};
  }

  // 4. Yesterday's steps, beside the week.
  const yday = data.activityDays.find(a => a.day === yesterday);
  const days = data.activityDays.filter(a => a.day < yesterday && a.steps && now - Date.parse(`${a.day}T12:00:00`) < 8 * 864e5);
  if (yday?.steps && days.length >= 3) {
    const avg = Math.round(days.reduce((a, d) => a + (d.steps ?? 0), 0) / days.length);
    return {kind: 'steps', title, text: `You walked ${yday.steps.toLocaleString('en-AU')} steps, beside your usual ${avg.toLocaleString('en-AU')} a day.`};
  }

  // 5. A tip, a different one each day.
  const n = Math.floor(now / 864e5) % TIPS.length;
  return {kind: 'tip', title: 'A tip for today', text: TIPS[n]};
}
