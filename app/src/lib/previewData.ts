// Development only: made-up readings for ?preview=shell, so screens can be checked without signing in.
export const PREVIEW = import.meta.env.DEV && new URLSearchParams(location.search).get('preview') === 'shell';

export function sampleReadings() {
  const end = Date.now() - 3 * 3600e3;
  const out: {measured_at: string; source: string; mmol: number}[] = [];
  for (let t = end - 24 * 3600e3; t <= end; t += 5 * 60e3) {
    const h = new Date(t).getHours() + new Date(t).getMinutes() / 60;
    const meal = (at: number, rise: number) => (h > at && h < at + 3 ? rise * Math.sin(((h - at) / 3) * Math.PI) : 0);
    out.push({measured_at: new Date(t).toISOString(), source: 'dexcom_api',
      mmol: Math.round((5.4 + meal(8, 2.4) + meal(13, 3.1) + meal(19.5, 5.2) + Math.sin(t / 9e5) * 0.15) * 10) / 10});
  }
  // Three finger-pricks: fasting, before lunch and two hours after dinner, a little off the sensor as in real life.
  for (const [h, off] of [[7.25, -0.3], [12.75, 0.2], [21.5, -0.9]] as const) {
    const near = out.find(r => { const d = new Date(r.measured_at); return d.getHours() === Math.floor(h) && d.getMinutes() >= (h % 1) * 60; });
    if (near) out.push({measured_at: new Date(Date.parse(near.measured_at) + 2 * 60e3).toISOString(), source: 'fingerprick', mmol: Math.round((near.mmol + off) * 10) / 10});
  }
  return out;
}
export const sampleDay = {day: '', steps: 7421, active_kcal: 312, resting_hr: 61, sleep_minutes: 412};
export const sampleWorkouts = [{start_at: new Date(new Date().setHours(7, 10, 0, 0)).toISOString(),
  end_at: new Date(new Date().setHours(7, 42, 0, 0)).toISOString(), workout_type: 'walking', avg_hr: 104, active_kcal: 140}];

export function sampleMeals(readings: {measured_at: string}[]) {
  const pick = (h: number) => readings.find(r => new Date(r.measured_at).getHours() === h)?.measured_at ?? new Date().toISOString();
  return [
    {id: 'b', eaten_at: pick(8), meal_type: 'breakfast', items: [{name: 'Idli'}, {name: 'Sambar'}, {name: 'Coconut chutney'}], carbs_g: 58},
    {id: 'l', eaten_at: pick(13), meal_type: 'lunch', items: [{name: 'Rice'}, {name: 'Dhal'}, {name: 'Beans curry'}], carbs_g: 82},
    {id: 'd', eaten_at: pick(19), meal_type: 'dinner', items: [{name: 'String hoppers'}, {name: 'Chicken curry'}], carbs_g: 95},
  ];
}

/** Three weeks of made-up data for the Insights preview: meals with different rises, some walks after dinner. */
export function sampleWeeks(days = 56) {
  const dishes = [
    {items: [{name: 'Idli'}, {name: 'Sambar'}], rise: 2.2, type: 'breakfast', h: 8},
    {items: [{name: 'White rice'}, {name: 'Dhal'}, {name: 'Beans curry'}], rise: 3.4, type: 'lunch', h: 13},
    {items: [{name: 'Roti'}, {name: 'Chana masala'}], rise: 2.6, type: 'dinner', h: 19.5},
    {items: [{name: 'String hoppers'}, {name: 'Chicken curry'}], rise: 2.9, type: 'dinner', h: 19.5},
    {items: [{name: 'Kiribath'}, {name: 'Lunu miris'}], rise: 4.1, type: 'breakfast', h: 8},
    {items: [{name: 'Red rice'}, {name: 'Dhal'}, {name: 'Gotu kola sambol'}], rise: 2.1, type: 'lunch', h: 13},
  ];
  const start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - days + 1);
  const meals: {id: string; eaten_at: string; meal_type: string; items: {name: string}[]; carbs_g: number; photo_paths: string[]; rise: number; walk: boolean}[] = [];
  const workouts: {start_at: string; end_at: string; workout_type: string; avg_hr: number}[] = [];
  const activity: {day: string; source: string; steps: number; sleep_minutes: number}[] = [];
  for (let d = 0; d < days; d++) {
    const day = new Date(start.getTime() + d * 864e5);
    const pick = (i: number) => dishes[(d * 3 + i) % dishes.length];
    for (const [i, slot] of [[0, 8], [1, 13], [2, 19.5]] as const) {
      const dish = {...pick(i)}; const at = new Date(day); at.setHours(Math.floor(slot), (slot % 1) * 60);
      const walk = slot === 19.5 && d % 3 === 0;
      meals.push({id: `m${d}-${i}`, eaten_at: at.toISOString(), meal_type: (['breakfast', 'lunch', 'dinner'] as const)[i], items: dish.items, carbs_g: Math.round(40 + dish.rise * 15), photo_paths: [],
        rise: dish.rise * (walk ? 0.6 : 1) * (0.85 + ((d * 7 + i) % 5) * 0.08), walk});
      if (walk) workouts.push({start_at: new Date(at.getTime() + 20 * 60e3).toISOString(), end_at: new Date(at.getTime() + 45 * 60e3).toISOString(), workout_type: 'walking', avg_hr: 102});
    }
    const key = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
    activity.push({day: key, source: 'health_connect', steps: 5200 + ((d * 1371) % 4800), sleep_minutes: 380 + ((d * 37) % 90)});
  }
  const readings: {measured_at: string; mmol: number; source: string}[] = [];
  const end = Math.min(Date.now() - 3 * 3600e3, start.getTime() + days * 864e5);
  for (let t = start.getTime(); t <= end; t += 5 * 60e3) {
    let g = 5.3 + Math.sin(t / 7.2e6) * 0.2;
    for (const m of meals) {
      const dt = (t - Date.parse(m.eaten_at)) / 60e3;
      if (dt > 0 && dt < 180) g += m.rise * Math.exp(-(((dt - 55) / 32) ** 2)) + (dt > 80 ? m.rise * 0.25 * Math.exp(-(((dt - 100) / 18) ** 2)) : 0);
    }
    readings.push({measured_at: new Date(t).toISOString(), mmol: Math.round(g * 10) / 10, source: 'dexcom_api'});
    // A fasting finger-prick most mornings, 0.1–0.6 mmol/L below the sensor.
    const at = new Date(t);
    if (at.getHours() === 7 && at.getMinutes() === 0 && at.getDate() % 4 !== 0)
      readings.push({measured_at: new Date(t + 3 * 60e3).toISOString(), mmol: Math.round((g - 0.1 - (at.getDate() % 6) * 0.1) * 10) / 10, source: 'fingerprick'});
  }
  return {readings, meals: meals.map(m => ({id: m.id, eaten_at: m.eaten_at, meal_type: m.meal_type, items: m.items, carbs_g: m.carbs_g, photo_paths: m.photo_paths})), workouts, activity};
}
