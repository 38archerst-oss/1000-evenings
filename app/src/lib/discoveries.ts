/**
 * Discoveries: things the person's own numbers have shown, collected like cards ("Rice rose less when you had dhal
 * with it"). Worked out in code from their logged meals and sensor readings; each needs enough meals to mean
 * something (usually 3 on each side). Descriptions only: rises are compared with the person's own other meals,
 * never called good or bad, and never turned into advice about medicine.
 */
import {compareRises, dailyStats, median, sleepVsNextDay} from './glucoseMetrics';
import type {Insights, MealInsight} from './insightsData';
import {groupMeals} from './repeatMeals';
import {dayOfLocal} from '../components/insights/charts';

export type Discovery = {id: string; title: string; text: string; kind: 'steady' | 'walk' | 'partner' | 'swap' | 'time' | 'sleep'};
type Fmt = {g: (mmol: number) => string; unit: string};

const STARCHES: [string, RegExp][] = [['Rice', /\brice\b/], ['Roti', /roti|chapati|chapathi|phulka/], ['Bread', /\bbread\b|toast/],
  ['String hoppers', /string hopper|idiyappam/], ['Idli', /\bidli/], ['Dosa', /dosa|thosai/], ['Pittu', /pittu|puttu/]];
const PARTNERS: [string, RegExp][] = [['dhal', /dhal|\bdal\b|lentil|parippu|sambar/], ['curd or yoghurt', /curd|yoghurt|yogurt|raita/],
  ['vegetables', /salad|vegetable|beans|gotu kola|mallung|spinach|cabbage|sambol|okra|bandakka|brinjal/], ['egg', /\begg/]];

const clean = (ms: MealInsight[]) => ms.filter(m => m.response && !m.overlapped);
const names = (m: MealInsight) => (m.items ?? []).map(i => i.name.toLowerCase()).join(' | ');
const r1 = (x: number) => Math.round(x * 10) / 10;

export function discoveries(data: Insights, f: Fmt): Discovery[] {
  const out: Discovery[] = [];
  const meals = clean(data.meals);
  const rise = (ms: MealInsight[]) => ms.map(m => m.response!.rise);

  // 1. A starch with and without a partner food (rice with dhal, roti with curd...).
  const partners: (Discovery & {gap: number})[] = [];
  for (const [starch, sre] of STARCHES) {
    const withStarch = meals.filter(m => sre.test(names(m)));
    if (withStarch.length < 6) continue;
    for (const [partner, pre] of PARTNERS) {
      const c = compareRises(rise(withStarch.filter(m => pre.test(names(m)))), rise(withStarch.filter(m => !pre.test(names(m)))));
      if (c.enough && c.difference! <= -0.3) partners.push({id: `partner-${starch}-${partner}`, kind: 'partner', gap: c.difference!,
        title: `${starch} with ${partner}`,
        text: `${starch} rose less when you had ${partner} with it: usually ${f.g(c.a.median!)} ${f.unit}, against ${f.g(c.b.median!)} without (${c.a.n} and ${c.b.n} meals).`});
    }
  }
  out.push(...partners.sort((a, b) => a.gap - b.gap).slice(0, 2).map(p => ({id: p.id, kind: p.kind, title: p.title, text: p.text})));

  // 2. Walking after meals.
  const walk = compareRises(rise(meals.filter(m => m.walkedAfter)), rise(meals.filter(m => !m.walkedAfter)));
  if (walk.enough && walk.difference! <= -0.3) out.push({id: 'walk', kind: 'walk', title: 'A walk after eating',
    text: `Meals with a walk after rose ${f.g(walk.a.median!)} ${f.unit} on average, against ${f.g(walk.b.median!)} without (${walk.a.n} and ${walk.b.n} meals).`});

  // 3. Red or parboiled rice against white rice.
  const white = meals.filter(m => /white rice|basmati|samba|\brice\b/.test(names(m)) && !/red rice|brown rice|parboiled|kekulu|suwandel/.test(names(m)));
  const other = meals.filter(m => /red rice|brown rice|parboiled|kekulu|suwandel/.test(names(m)));
  const swap = compareRises(rise(other), rise(white));
  if (swap.enough && swap.difference! <= -0.3) out.push({id: 'swap-rice', kind: 'swap', title: 'Red or brown rice',
    text: `Red, brown or parboiled rice usually rose ${f.g(swap.a.median!)} ${f.unit}, against ${f.g(swap.b.median!)} for white rice.`});

  // 4. The steadiest meal of each kind (measured twice or more).
  for (const type of ['breakfast', 'lunch', 'dinner']) {
    // "Steadiest" only means something with at least two different meals of that kind to choose between.
    const measured = groupMeals(meals.filter(m => m.meal_type === type)).filter(g => g.medianRise != null && g.risenMeals >= 2)
      .sort((a, b) => a.medianRise! - b.medianRise!);
    const best = measured.length >= 2 ? measured[0] : null;
    if (best) out.push({id: `steady-${type}-${best.key}`, kind: 'steady', title: `Your steadiest ${type}`,
      text: `${best.label} usually rose ${f.g(best.medianRise!)} ${f.unit} (${best.risenMeals} times measured).`});
  }

  // 5. Breakfasts against dinners.
  const bf = rise(meals.filter(m => m.meal_type === 'breakfast')), dn = rise(meals.filter(m => m.meal_type === 'dinner'));
  if (bf.length >= 3 && dn.length >= 3 && Math.abs(median(bf) - median(dn)) >= 0.5) {
    const [hi, lo, hiV, loV] = median(dn) > median(bf) ? ['dinners', 'breakfasts', median(dn), median(bf)] as const : ['breakfasts', 'dinners', median(bf), median(dn)] as const;
    out.push({id: `time-${hi}`, kind: 'time', title: 'Time of day',
      text: `Your ${hi} usually rose more than your ${lo}: ${f.g(r1(hiV))} against ${f.g(r1(loV))} ${f.unit}.`});
  }

  // 6. Sleep and the next day.
  const meanByDay = new Map(dailyStats(data.series, dayOfLocal).map(d => [d.day, d.mean]));
  const nights = data.activityDays.filter(a => a.sleep && a.sleep > 0).map(a => ({sleepMinutes: a.sleep!, nextDayMean: meanByDay.get(a.day)}))
    .filter((n): n is {sleepMinutes: number; nextDayMean: number} => n.nextDayMean != null);
  const [short, , long] = sleepVsNextDay(nights);
  if (short.nights >= 3 && long.nights >= 3 && short.nextDayMean! - long.nextDayMean! >= 0.3) out.push({id: 'sleep', kind: 'sleep', title: 'Sleep and the next day',
    text: `After 7 hours or more of sleep, your day averaged ${f.g(long.nextDayMean!)} ${f.unit}, against ${f.g(short.nextDayMean!)} after under 6 hours.`});

  return out;
}

/** Which discoveries this phone has already shown (a per-phone convenience, so new ones can be marked). */
const SEEN = 'te-discoveries-seen';
export function seenDiscoveries(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(SEEN) ?? '[]') as string[]); } catch { return new Set(); }
}
export function markSeen(ids: string[]) {
  try { localStorage.setItem(SEEN, JSON.stringify([...new Set([...seenDiscoveries(), ...ids])])); } catch { /* private mode */ }
}

