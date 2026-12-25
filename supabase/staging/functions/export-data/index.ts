// "Send me my data": everything stored about the caller, as one JSON document.
//   POST (signed in) → {exported_at, tables: {...}, photos: [{bucket, path, url}]}
// Photo links are signed and work for 7 days. Dexcom sign-in tokens are left out: they are keys, not data.
// Deployed with verify_jwt off; userFrom checks the caller.
import {admin, cors, json, userFrom} from '../_shared/http.ts';
import {userFiles} from '../_shared/user_files.ts';

const TABLES: {name: string; column: string; order?: string}[] = [
  {name: 'profiles', column: 'id'},
  {name: 'glucose_readings', column: 'user_id', order: 'measured_at'},
  {name: 'meter_readings', column: 'user_id', order: 'measured_at'},
  {name: 'meter_averages', column: 'user_id', order: 'seen_at'},
  {name: 'body_measurements', column: 'user_id', order: 'measured_at'},
  {name: 'lab_reports', column: 'user_id', order: 'collected_on'},
  {name: 'goals', column: 'user_id', order: 'created_at'},
  {name: 'coach_notes', column: 'user_id', order: 'created_at'},
  {name: 'lab_results', column: 'user_id', order: 'collected_on'},
  {name: 'meals', column: 'user_id', order: 'eaten_at'},
  {name: 'activity_daily', column: 'user_id', order: 'day'},
  {name: 'workouts', column: 'user_id', order: 'start_at'},
  {name: 'weekly_reports', column: 'user_id', order: 'week_start'},
  {name: 'coach_messages', column: 'user_id', order: 'created_at'},
  {name: 'connections', column: 'user_id'},
  {name: 'ai_calls', column: 'user_id', order: 'created_at'},
];

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', {headers: cors});
  if (req.method !== 'POST') return json({error: 'Method not allowed'}, 405);
  const uid = await userFrom(req);
  if (!uid) return json({error: 'Sign in first'}, 401);
  const db = admin();
  try {
    const tables: Record<string, unknown[]> = {};
    for (const t of TABLES) {
      const rows: unknown[] = [];
      for (let page = 0; page < 200; page++) {
        let q = db.from(t.name).select('*').eq(t.column, uid).range(page * 1000, page * 1000 + 999);
        if (t.order) q = q.order(t.order);
        const {data, error} = await q;
        if (error) throw error;
        rows.push(...(data ?? []));
        if (!data || data.length < 1000) break;
      }
      tables[t.name] = rows;
    }
    const {data: links} = await db.from('family_links').select('*').or(`owner_id.eq.${uid},viewer_id.eq.${uid}`);
    tables.family_links = links ?? [];
    const {data: user} = await db.auth.admin.getUserById(uid);
    const photos = [];
    for (const f of await userFiles(db, uid)) {
      const {data} = await db.storage.from(f.bucket).createSignedUrl(f.path, 7 * 86400);
      photos.push({...f, url: data?.signedUrl ?? null});
    }
    return json({
      app: '1000 Evenings (staging)', exported_at: new Date().toISOString(),
      account: {id: uid, email: user?.user?.email ?? null, created_at: user?.user?.created_at ?? null},
      note: 'Glucose is in mmol/L. Times are in UTC. Photo links work for 7 days from the export.',
      tables, photos,
    });
  } catch (e) {
    console.error(e);
    return json({error: 'Your data could not be gathered right now. Try again soon.'}, 500);
  }
});
