import {readFileSync} from 'node:fs';
import {eveningDays, eveningStats, pathMessage} from '../src/lib/progress.ts';
// Run: npm run test:metrics  (needs python3; compares with tools/cgm/analyse_meals.py, then checks the other helpers)
import {execFileSync} from 'node:child_process';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {challengeWindow, goalProgress, type Goal, fingerStats, morningByDay, compareFingerpricks, compareRises, dailyStats, quantile, sleepVsNextDay, typicalDay, exerciseResponse, fingerSummary, fingerpricks, foodKey, mealResponse, oneSource, overlaps, rankFoods, summarise} from '../src/lib/glucoseMetrics.ts';
const file = join(mkdtempSync(join(tmpdir(), 'metrics-')), 'cases.json');
execFileSync('python3', [fileURLToPath(new URL('./make_metric_cases.py', import.meta.url)), file]);
const cases = JSON.parse(readFileSync(file, 'utf8'));
let bad = 0;
// Python works in mg/dL and misses a reading exactly 0.5 mmol/L above the start by float rounding; that is the only allowed difference.
const exactHalf = (s: {t: number; mmol: number}[], r: {start: number; minutesToReturn: number | null}, t0: number) =>
  r.minutesToReturn !== null && Math.abs(s.find(p => p.t === t0 + r.minutesToReturn! * 60000)!.mmol - (r.start + 0.5)) < 1e-6;
for (const [i, c] of cases.entries()) {
  const series = c.pts.map(([t, g]: [string, number]) => ({t: Date.parse(t), mmol: g}));
  const r = mealResponse(series, Date.parse(c.t0), c.step);
  const e = c.expected;
  const same = e === null ? r === null : r !== null &&
    Math.abs(r.start - e.start_mmol) < 0.011 && Math.abs(r.peak - e.peak_mmol) < 0.011 && Math.abs(r.rise - e.rise_mmol) < 0.011 &&
    r.minutesToPeak === e.minutes_to_peak && ((r.minutesToReturn ?? '') === e.minutes_to_return || exactHalf(series, r, Date.parse(c.t0))) && Math.abs(r.area2h - e.area_2h_mmol_min) < 0.11 && r.readings === e.readings_3h;
  if (!same) { bad++; console.log('DIFF', i, JSON.stringify(r), JSON.stringify(e)); }
}
console.log(bad ? `FAIL ${bad} of ${cases.length} meal curves` : `ok all ${cases.length} meal curves match the Python`);

const check = (ok: boolean, what: string) => { console.log(ok ? 'ok' : 'FAIL', what); if (!ok) bad++; };
const at = (min: number) => Date.UTC(2026, 11, 20, 12, 0) + min * 60000;
const flat = (mmol: number, from: number, to: number) => Array.from({length: (to - from) / 5 + 1}, (_, i) => ({t: at(from + i * 5), mmol}));
check(foodKey('Rice (white)') === foodKey('white rice') && foodKey('Pistachio gelato (2 scoops)') === 'gelato pistachio', 'food names group together');
const rise = (r: number) => ({start: 5, peak: 5 + r, rise: r, minutesToPeak: 50, minutesToReturn: 120, area2h: 100, readings: 36});
const ranked = rankFoods([
  {id: 'a', eaten_at: '', items: [{name: 'White rice'}, {name: 'Dhal'}], response: rise(3), overlapped: false},
  {id: 'b', eaten_at: '', items: [{name: 'rice (white)'}], response: rise(4), overlapped: false},
  {id: 'c', eaten_at: '', items: [{name: 'Dhal'}], response: rise(1), overlapped: false},
  {id: 'd', eaten_at: '', items: [{name: 'Dhal'}], response: rise(9), overlapped: true},
  {id: 'e', eaten_at: '', items: [{name: 'Roti'}], response: null, overlapped: false},
]);
check(ranked.length === 2 && ranked[0].name === 'White rice' && ranked[0].medianRise === 3.5 && ranked[1].medianRise === 2, 'foods ranked by median rise, overlapping and incomplete meals left out');
check(overlaps('2026-12-20T12:00:00Z', [{eaten_at: '2026-12-20T13:30:00Z'}]) && !overlaps('2026-12-20T12:00:00Z', [{eaten_at: '2026-12-20T14:30:00Z'}]), 'overlap means another meal within 2 hours');
const walk = [...flat(7, -15, 0), ...flat(6, 5, 30), ...flat(5.5, 35, 95)];
const ex = exerciseResponse(walk, at(0), at(30));
check(!!ex && ex.start === 7 && ex.lowest === 6 && ex.atEnd === 6 && ex.hourAfter === 5.5 && ex.change === -1, 'walk: before, lowest, at end, an hour after');
const day = [...flat(5, 0, 600), ...flat(11, 605, 700), ...flat(3.5, 705, 720)];
const sm = summarise(day)!;
check(sm.readings === day.length && sm.above10 > 0 && sm.below39 > 0 && sm.in39to10 + sm.above10 + sm.below39 >= 99, 'summary shares add up');
const two = oneSource([{measured_at: '2026-12-20T12:00:00Z', mmol: 5, source: 'health_connect'}, {measured_at: '2026-12-20T12:00:00Z', mmol: 5.1, source: 'dexcom_api'},
  {measured_at: '2026-12-20T12:05:00Z', mmol: 5.2, source: 'dexcom_api'}, {measured_at: '2026-12-20T12:07:00Z', mmol: 9, source: 'fingerprick'}]);
check(two.length === 2 && two[0].mmol === 5.1, 'one route kept when readings arrive twice');
const fp = fingerpricks([{measured_at: '2026-12-20T12:07:00Z', mmol: 6.5, source: 'fingerprick'}, {measured_at: '2026-12-20T12:08:00Z', mmol: 6.5, source: 'fingerprick'},
  {measured_at: '2026-12-20T15:00:00Z', mmol: 8, source: 'fingerprick'}, {measured_at: '2026-12-20T12:05:00Z', mmol: 6, source: 'dexcom_api'}]);
check(fp.length === 2 && fp[0].mmol === 6.5, 'finger-pricks kept apart, the same reading entered twice counted once');
const cgm = [{t: at(0), mmol: 6}, {t: at(5), mmol: 7}, {t: at(10), mmol: 8}, {t: at(60), mmol: 5}];
const fc = compareFingerpricks(cgm, [{t: at(7), mmol: 7}, {t: at(35), mmol: 6}, {t: at(120), mmol: 5}]);
check(fc.length === 1 && fc[0].sensor === 7.4 && fc[0].diff === 0.4, 'sensor read off the curve at the finger-prick; none when no reading within 15 min');
const fs = fingerSummary([{t: 0, finger: 5, sensor: 6, diff: 1}, {t: 1, finger: 10, sensor: 9, diff: -1}])!;
check(fs.count === 2 && fs.meanDiff === 0 && fs.meanAbsDiff === 1 && fs.meanAbsPct === 15, 'average gap, average size of gap, and as a share');
check(quantile([1, 2, 3, 4, 5], 0.5) === 3 && quantile([1, 2, 3, 4], 0.25) === 1.75, 'quantiles');
const hourOfUtc = (t: number) => new Date(t).getUTCHours() + new Date(t).getUTCMinutes() / 60;
const twoDays = [...flat(5, 0, 55), ...flat(9, 1440, 1495)]; // 12:00–12:55 on two days, 5 then 9
const td = typicalDay(twoDays, hourOfUtc);
check(td.length === 2 && td[0].hour === 12.25 && td[0].median === 7 && td[0].p25 === 5 && td[0].p75 === 9, 'typical day: each half hour across days, median and middle half');
const ds = dailyStats(twoDays, t => new Date(t).toISOString().slice(0, 10), 5);
check(ds.length === 2 && ds[0].mean === 5 && ds[0].inRange === 100 && ds[1].mean === 9, 'daily average and time in range');
const cr = compareRises([1, 2, 3], [3, 4]);
check(!cr.enough && cr.needB === 1 && cr.a.median === 2 && compareRises([1, 2, 3], [3, 4, 5]).difference === -2, 'compare rises: needs 3 each, says how many more');
const sb = sleepVsNextDay([{sleepMinutes: 300, nextDayMean: 7}, {sleepMinutes: 450, nextDayMean: 6}, {sleepMinutes: 480, nextDayMean: 5}]);
check(sb[0].nights === 1 && sb[0].nextDayMean === 7 && sb[1].nights === 0 && sb[2].nextDayMean === 5.5, 'sleep grouped with the next day');
const hr = (h: number, day = 20) => Date.UTC(2026, 11, day, h, 0);
const pricks = [{t: hr(7), mmol: 6, marker: null}, {t: hr(9, 21), mmol: 5, marker: 'fasting'}, {t: hr(8, 21), mmol: 9, marker: 'after_meal'},
  {t: hr(20, 21), mmol: 8, marker: 'after_meal'}, {t: hr(12, 22), mmol: 7, marker: 'before_meal'}];
const fst = fingerStats(pricks, hourOfUtc)!;
check(fst.count === 5 && fst.mean === 7 && fst.min === 5 && fst.max === 9 && fst.morning?.n === 2 && fst.morning.mean === 5.5,
  'finger-pricks: average, range, and morning means fasting or 4–10 am unless after a meal');
check(fst.byMarker.map(g => `${g.key}:${g.n}:${g.mean}`).join() === 'fasting:1:5,before_meal:1:7,after_meal:2:8.5' && fst.byTime.find(g => g.key === 'evening')?.n === 1,
  'finger-pricks grouped by meal tag and time of day');
const mbd = morningByDay(pricks, hourOfUtc, t => new Date(t).toISOString().slice(0, 10));
check(mbd.length === 2 && mbd[0].mmol === 6 && mbd[1].mmol === 5, 'first morning reading of each day');
check(fingerStats([], hourOfUtc) === null, 'no finger-pricks, no numbers');

const dayUtc = (t: number) => new Date(t).toISOString().slice(0, 10);
const goal = (kind: Goal['kind'], target: number): Goal => ({id: kind, kind, target, unit: null, source: 'me', doctor_name: null, note: null, text: null, set_on: '2026-12-01', review_on: null});
const wk = {from: Date.UTC(2026, 11, 20), to: Date.UTC(2026, 11, 27),
  meals: [{t: hr(19), mealType: 'dinner', walkedAfter: true}, {t: hr(20, 21), mealType: null, walkedAfter: false}, {t: hr(19, 22), mealType: null, walkedAfter: true},
    {t: hr(13, 22), mealType: 'lunch', walkedAfter: true}, {t: hr(19, 10), mealType: 'dinner', walkedAfter: true}],
  days: [{day: '2026-12-20', steps: 8000, sleepMinutes: 420}, {day: '2026-12-21', steps: 5000, sleepMinutes: 390}, {day: '2026-12-22', steps: null, sleepMinutes: 0}, {day: '2026-12-10', steps: 20000, sleepMinutes: 600}],
  fingers: pricks, series: [] as {t: number; mmol: number}[], weight: {kg: 78.4, at: '2026-12-22'}, hba1c: null};
const gp = (kind: Goal['kind'], target: number, inp = wk) => goalProgress(goal(kind, target), inp, hourOfUtc, dayUtc);
check(gp('walk_after_dinner', 5).met === 2 && gp('walk_after_dinner', 5).of === 5 && gp('log_dinners', 5).met === 3, 'goals: dinners this week (tagged, or 5–10 pm), walked after');
check(gp('steps', 7000).met === 1 && gp('steps', 7000).of === 2 && gp('steps', 7000).value === 6500 && gp('sleep', 7).met === 1 && gp('sleep', 7).value === 405, 'goals: steps and sleep days that reached it, this week only');
check(gp('morning_pricks', 3).met === 2, 'goals: morning finger-pricks counted');
const mg = gp('morning_glucose', 5.5);
check(mg.met === 1 && mg.of === 2 && mg.value === 5.5 && mg.basis === 'finger-pricks', 'goals: first morning finger-prick each day against the target');
const sensorMornings = {...wk, fingers: [], series: [5, 5.5, 6, 6.5].flatMap((m, i) => [0, 20, 40].map(k => ({t: Date.UTC(2026, 11, 20 + i, 5, k), mmol: m})))};
const ms2 = gp('morning_glucose', 5.5, sensorMornings);
check(ms2.met === 2 && ms2.of === 4 && ms2.basis === 'sensor', 'goals: sensor 5–7 am when there are no morning finger-pricks');
check(gp('after_meal_glucose', 8.5).met === 1 && gp('after_meal_glucose', 8.5).of === 2, 'goals: finger-pricks tagged after a meal');
check(gp('weight', 75).value === 78.4 && gp('hba1c', 6).value === null && gp('custom', 1).met === null, 'goals: latest weight, nothing invented');
const midUtc = (d: string) => Date.parse(`${d}T00:00:00Z`);
const ch = {...goal('walk_after_dinner', 5), set_on: '2026-12-20', ends_on: '2026-12-26'};
const cw = challengeWindow(ch, Date.UTC(2026, 11, 22, 21), midUtc)!;
check(cw.days === 7 && cw.day === 3 && !cw.finished && cw.from === Date.UTC(2026, 11, 20) && cw.to === Date.UTC(2026, 11, 22, 21), 'challenge: day 3 of 7, counted from the start');
const done = challengeWindow(ch, Date.UTC(2026, 11, 28), midUtc)!;
check(done.finished && done.day === 7 && done.to === Date.UTC(2026, 11, 27), 'challenge: finished after the last day, window stops at its end');
check(challengeWindow(goal('steps', 7000), Date.now(), midUtc) === null, 'ongoing goals have no challenge window');
const cp = goalProgress(ch, {...wk, from: cw.from, to: cw.to}, hourOfUtc, dayUtc);
check(cp.met === 2 && cp.of === 5, 'challenge progress counts inside its own window');
const evDays = eveningDays({meals: [{t: hr(19, 20), mealType: null}, {t: hr(8, 21), mealType: 'breakfast'}, {t: hr(13, 22), mealType: 'dinner'}],
  walks: [{t: hr(18, 23)}, {t: hr(7, 24)}]}, hourOfUtc, dayUtc);
check([...evDays].sort().join() === '2026-12-20,2026-12-22,2026-12-23', 'evenings: dinner (tagged or 5–10 pm) or a walk after 5 pm; breakfast and morning walks do not count');
const many = new Set(Array.from({length: 30}, (_, i) => dayUtc(Date.UTC(2026, 10, 1) + i * 864e5)));
const evs = eveningStats(many, Date.UTC(2026, 10, 30, 20), dayUtc);
check(evs.total === 30 && evs.fresh === 30 && evs.reached.map(r => r.at).join() === '1,7,14,30' && evs.next?.at === 50 && evs.next.left === 20 && evs.last7 === 7, 'evenings: milestones, next milestone and the last 7');
const later = eveningStats(many, Date.UTC(2026, 11, 20, 20), dayUtc);
check(later.total === 30 && later.fresh === null && later.last7 === 0 && /20 more to reach 50/.test(pathMessage(later)), 'evenings: missed days never reduce the total, and the message never mentions them');
process.exitCode = bad ? 1 : 0;
