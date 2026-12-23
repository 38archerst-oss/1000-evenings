// "Delete my account and data". Removes every photo, then the account; every table row goes with it
// (all tables reference auth.users with on delete cascade, including family links and Dexcom tokens).
//   POST {confirm: "DELETE"} (signed in) → {deleted: true, photos}
// Deployed with verify_jwt off; userFrom checks the caller.
import {admin, cors, json, userFrom} from '../_shared/http.ts';
import {userFiles} from '../_shared/user_files.ts';

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', {headers: cors});
  if (req.method !== 'POST') return json({error: 'Method not allowed'}, 405);
  const uid = await userFrom(req);
  if (!uid) return json({error: 'Sign in first'}, 401);
  const body = await req.json().catch(() => ({})) as {confirm?: unknown};
  if (body.confirm !== 'DELETE') return json({error: 'Type DELETE to confirm.'}, 400);
  const db = admin();
  try {
    const files = await userFiles(db, uid);
    for (const bucket of new Set(files.map(f => f.bucket))) {
      const paths = files.filter(f => f.bucket === bucket).map(f => f.path);
      for (let i = 0; i < paths.length; i += 100) {
        const {error} = await db.storage.from(bucket).remove(paths.slice(i, i + 100));
        if (error) throw error;
      }
    }
    const {error} = await db.auth.admin.deleteUser(uid);
    if (error) throw error;
    console.log('account deleted', {photos: files.length});
    return json({deleted: true, photos: files.length});
  } catch (e) {
    console.error(e);
    return json({error: 'The account could not be fully deleted. Some photos may already be gone; try again to finish.'}, 500);
  }
});
