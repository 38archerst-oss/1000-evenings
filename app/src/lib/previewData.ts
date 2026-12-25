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
  const marks: {measured_at: string; meal_marker: string | null}[] = [];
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
    if (at.getHours() === 7 && at.getMinutes() === 0 && at.getDate() % 4 !== 0) {
      const iso = new Date(t + 3 * 60e3).toISOString();
      readings.push({measured_at: iso, mmol: Math.round((g - 0.1 - (at.getDate() % 6) * 0.1) * 10) / 10, source: 'fingerprick'});
      if (at.getDate() % 2) marks.push({measured_at: iso, meal_marker: 'fasting'});
    }
    // Now and then a check two hours after dinner.
    if (at.getHours() === 21 && at.getMinutes() === 0 && at.getDate() % 3 === 0) {
      const iso = new Date(t + 4 * 60e3).toISOString();
      readings.push({measured_at: iso, mmol: Math.round((g + 0.3) * 10) / 10, source: 'fingerprick'});
      marks.push({measured_at: iso, meal_marker: 'after_meal'});
    }
  }
  const meterAverages = [{days: 7, glucose_mmol: 6.3, readings: 6, meal_marker: 'all', seen_at: new Date().toISOString()},
    {days: 30, glucose_mmol: 6.5, readings: 24, meal_marker: 'all', seen_at: new Date().toISOString()}];
  return {readings, meals: meals.map(m => ({id: m.id, eaten_at: m.eaten_at, meal_type: m.meal_type, items: m.items, carbs_g: m.carbs_g, photo_paths: m.photo_paths})), workouts, activity, marks, meterAverages};
}

/** Preview only: two DEXA scans and a few months of smart-scale weigh-ins. */
export function sampleBody() {
  const day = (d: number) => new Date(Date.now() - d * 864e5).toISOString();
  const scale = Array.from({length: 40}, (_, i) => ({id: `w${i}`, measured_at: day(i * 3 + 1), source: 'health_connect' as const,
    weight_kg: Math.round((78.2 + i * 0.06 + Math.sin(i) * 0.3) * 10) / 10, body_fat_pct: null, fat_mass_kg: null, lean_mass_kg: null,
    visceral_fat_g: null, visceral_fat_area_cm2: null, regions: {}, bone: {}, provider: null, photo_paths: []}));
  const scan = (d: number, w: number, f: number, vat: number, android: number) => ({id: `s${d}`, measured_at: day(d), source: 'dexa' as const,
    weight_kg: w, body_fat_pct: f, fat_mass_kg: Math.round(w * f) / 100, lean_mass_kg: Math.round(w * (96 - f)) / 100, visceral_fat_g: vat,
    visceral_fat_area_cm2: null, regions: {android_fat_pct: android, trunk_fat_pct: android - 3}, bone: {}, provider: 'Sample clinic', photo_paths: ['x']});
  return [...scale.slice(0, 2), scan(5, 78.0, 27.9, 1210, 36.1), ...scale.slice(2, 30), scan(95, 80.1, 30.2, 1390, 39.4), ...scale.slice(30)]
    .sort((a, b) => b.measured_at.localeCompare(a.measured_at));
}

/** Preview only: two blood test reports, six months apart. */
export function sampleLabs() {
  const rows: {test_key: string | null; name: string; unit: string; ref_low: number | null; ref_high: number | null; ref_text: string; a: number; b: number; flagB?: string}[] = [
    {test_key: 'hba1c', name: 'HbA1c', unit: '%', ref_low: null, ref_high: 6.0, ref_text: '<6.0', a: 6.1, b: 5.9},
    {test_key: 'fasting_glucose', name: 'Glucose (fasting)', unit: 'mmol/L', ref_low: 3.0, ref_high: 5.4, ref_text: '3.0-5.4', a: 5.8, b: 5.5, flagB: 'H'},
    {test_key: 'triglycerides', name: 'Triglycerides', unit: 'mmol/L', ref_low: null, ref_high: 2.0, ref_text: '<2.0', a: 2.3, b: 1.7},
    {test_key: 'hdl', name: 'HDL Cholesterol', unit: 'mmol/L', ref_low: 1.0, ref_high: null, ref_text: '>1.0', a: 1.0, b: 1.1},
    {test_key: 'ldl', name: 'LDL Cholesterol', unit: 'mmol/L', ref_low: null, ref_high: 3.0, ref_text: '<3.0', a: 3.4, b: 3.1},
    {test_key: 'alt', name: 'ALT', unit: 'U/L', ref_low: 5, ref_high: 40, ref_text: '5-40', a: 46, b: 35},
    {test_key: null, name: 'Vitamin D (25-OH)', unit: 'nmol/L', ref_low: 50, ref_high: null, ref_text: '>50', a: 42, b: 61},
  ];
  const d1 = new Date(Date.now() - 200 * 864e5).toLocaleDateString('en-CA'), d2 = new Date(Date.now() - 20 * 864e5).toLocaleDateString('en-CA');
  return rows.flatMap((r, i) => [
    {id: `a${i}`, report_id: 'r1', collected_on: d1, test_key: r.test_key, name: r.name, value: r.a, value_text: null, unit: r.unit, ref_low: r.ref_low, ref_high: r.ref_high, ref_text: r.ref_text, flag: null},
    {id: `b${i}`, report_id: 'r2', collected_on: d2, test_key: r.test_key, name: r.name, value: r.b, value_text: null, unit: r.unit, ref_low: r.ref_low, ref_high: r.ref_high, ref_text: r.ref_text, flag: r.flagB ?? null},
  ]).sort((x, y) => y.collected_on.localeCompare(x.collected_on));
}
