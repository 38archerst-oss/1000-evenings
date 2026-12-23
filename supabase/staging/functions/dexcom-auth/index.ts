// Dexcom sign-in. Deployed with verify_jwt off because Dexcom's redirect carries no Supabase token;
// the app's own calls are checked with userFrom() instead.
//   POST {action: "start"}       (signed in)  → {url} of Dexcom's sign-in page
//   POST {action: "disconnect"}  (signed in)  → removes the saved Dexcom tokens
//   GET  ?code=…&state=…         (Dexcom's redirect) → saves tokens, then sends the browser back to the app
import {admin, cors, apiBase, env, exchangeCode, json, makeState, readState, redirectUri, saveTokens, syncUser, userFrom} from '../_shared/dexcom.ts';

const APP_RETURN = 'thousandevenings://dexcom';
const back = (params: Record<string, string>) =>
  new Response(null, {status: 302, headers: {Location: `${APP_RETURN}?${new URLSearchParams(params)}`}});

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', {headers: cors});
  const url = new URL(req.url);

  if (req.method === 'GET') {
    const code = url.searchParams.get('code');
    const state = url.searchParams.get('state') ?? '';
    if (url.searchParams.get('error')) return back({result: 'cancelled'});
    const uid = await readState(state);
    if (!code || !uid) return back({result: 'error', reason: 'The sign-in link expired. Try again from the app.'});
    try {
      const db = admin();
      await saveTokens(db, uid, await exchangeCode(code));
      await db.from('connections').upsert({user_id: uid, provider: 'dexcom', status: 'connected', updated_at: new Date().toISOString()});
      try { await syncUser(db, uid); } catch (e) { console.error('first sync failed', e); }
      return back({result: 'connected'});
    } catch (e) {
      console.error(e);
      return back({result: 'error', reason: 'Dexcom did not accept the sign-in. Try again.'});
    }
  }

  if (req.method !== 'POST') return json({error: 'Method not allowed'}, 405);
  const uid = await userFrom(req);
  if (!uid) return json({error: 'Sign in first'}, 401);
  const {action} = await req.json().catch(() => ({action: ''}));

  if (action === 'start') {
    try {
      const params = new URLSearchParams({client_id: env('DEXCOM_CLIENT_ID'), redirect_uri: redirectUri(),
        response_type: 'code', scope: 'offline_access', state: await makeState(uid)});
      return json({url: `${apiBase()}/v2/oauth2/login?${params}`});
    } catch {
      return json({error: 'The Dexcom connection is not set up on the server yet.'}, 503);
    }
  }
  if (action === 'disconnect') {
    const db = admin();
    await db.from('dexcom_tokens').delete().eq('user_id', uid);
    await db.from('connections').upsert({user_id: uid, provider: 'dexcom', status: 'disconnected', updated_at: new Date().toISOString()});
    return json({ok: true});
  }
  return json({error: 'Unknown action'}, 400);
});
