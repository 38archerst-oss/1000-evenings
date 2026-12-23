// Development only: made-up readings for ?preview=shell, so screens can be checked without signing in.
export const PREVIEW = import.meta.env.DEV && new URLSearchParams(location.search).get('preview') === 'shell';

export function sampleReadings() {
  const end = Date.now() - 3 * 3600e3;
  const out = [];
  for (let t = end - 24 * 3600e3; t <= end; t += 5 * 60e3) {
    const h = new Date(t).getHours() + new Date(t).getMinutes() / 60;
    const meal = (at: number, rise: number) => (h > at && h < at + 3 ? rise * Math.sin(((h - at) / 3) * Math.PI) : 0);
    out.push({measured_at: new Date(t).toISOString(), source: 'dexcom_api',
      mmol: Math.round((5.4 + meal(8, 2.4) + meal(13, 3.1) + meal(19.5, 5.2) + Math.sin(t / 9e5) * 0.15) * 10) / 10});
  }
  return out;
}
export const sampleDay = {day: '', steps: 7421, active_kcal: 312, resting_hr: 61, sleep_minutes: 412};
export const sampleWorkouts = [{start_at: new Date(new Date().setHours(7, 10, 0, 0)).toISOString(),
  end_at: new Date(new Date().setHours(7, 42, 0, 0)).toISOString(), workout_type: 'walking', avg_hr: 104, active_kcal: 140}];
