// Pulls new Dexcom readings into glucose_readings.
//   POST (signed in)                     → syncs the caller now ("Sync now" in the app)
//   POST with header x-cron-secret       → syncs everyone with Dexcom connected (every 30 minutes, pg_cron;
//                                          the secret is generated inside the database's Vault)
// Deployed with verify_jwt off; both paths are checked here.
import {admin, cors, json, syncUser, userFrom} from '../_shared/dexcom.ts';

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', {headers: cors});
  if (req.method !== 'POST') return json({error: 'Method not allowed'}, 405);
  const db = admin();

  const cron = req.headers.get('x-cron-secret');
  if (cron) {
    // The schedule's secret lives in the database's Vault; check_cron_secret compares without revealing it.
    const envSecret = Deno.env.get('CRON_SECRET');
    const {data: vaultOk} = await db.rpc('check_cron_secret', {secret: cron});
    if (vaultOk !== true && !(envSecret && cron === envSecret)) return json({error: 'Forbidden'}, 403);
    const {data: users} = await db.from('dexcom_tokens').select('user_id');
    const results: Record<string, unknown> = {};
    for (const {user_id} of users ?? []) {
      try { results[user_id] = await syncUser(db, user_id); }
      catch (e) { results[user_id] = {error: e instanceof Error ? e.message : String(e)}; }
    }
    return json({users: Object.keys(results).length, results});
  }

  const uid = await userFrom(req);
  if (!uid) return json({error: 'Sign in first'}, 401);
  try {
    return json(await syncUser(db, uid));
  } catch (e) {
    return json({error: e instanceof Error ? e.message : String(e)}, 502);
  }
});
