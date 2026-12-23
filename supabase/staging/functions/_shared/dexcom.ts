// Dexcom API v3 helpers shared by dexcom-auth and dexcom-sync (Supabase Edge Functions, Deno).
//
// Secrets (set with `supabase secrets set` on the staging project, never in code):
//   DEXCOM_CLIENT_ID, DEXCOM_CLIENT_SECRET  from developer.dexcom.com → your app
//   DEXCOM_API_BASE   https://sandbox-api.dexcom.com while testing with Dexcom's made-up users;
//                     the real-data host once Dexcom approves the app (see docs/dexcom-connector.md)
//   CRON_SECRET       optional; the 30-minute schedule normally uses a secret generated in the database's Vault
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase automatically.
import {createClient, type SupabaseClient} from 'npm:@supabase/supabase-js@2.121.0';

export const MGDL_PER_MMOL = 18.016;
const MAX_WINDOW_DAYS = 30; // Dexcom allows at most 30 days per EGV request.
const FIRST_SYNC_DAYS = 90; // How far back the first connection looks (fetched 30 days at a time).

export function env(name: string): string {
  const v = Deno.env.get(name);
  if (!v) throw new Error(`Missing secret ${name}`);
  return v;
}
export const apiBase = () => (Deno.env.get('DEXCOM_API_BASE') ?? 'https://sandbox-api.dexcom.com').replace(/\/$/, '');
export const redirectUri = () => `${env('SUPABASE_URL')}/functions/v1/dexcom-auth`;
export const admin = (): SupabaseClient => createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), {auth: {persistSession: false}});

// ---- OAuth state: the user id plus an expiry, signed so the callback can trust it ----
async function hmac(data: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env('DEXCOM_CLIENT_SECRET')),
    {name: 'HMAC', hash: 'SHA-256'}, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data));
  return btoa(String.fromCharCode(...new Uint8Array(sig))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export async function makeState(uid: string): Promise<string> {
  const body = `${uid}.${Date.now() + 15 * 60_000}`;
  return `${body}.${await hmac(body)}`;
}
export async function readState(state: string): Promise<string | null> {
  const [uid, exp, sig] = state.split('.');
  if (!uid || !exp || !sig || Number(exp) < Date.now()) return null;
  return (await hmac(`${uid}.${exp}`)) === sig ? uid : null;
}

// ---- Tokens ----
type TokenResponse = {access_token: string; refresh_token: string; expires_in: number};
async function tokenRequest(params: Record<string, string>): Promise<TokenResponse> {
  const res = await fetch(`${apiBase()}/v2/oauth2/token`, {
    method: 'POST',
    headers: {'Content-Type': 'application/x-www-form-urlencoded'},
    body: new URLSearchParams({client_id: env('DEXCOM_CLIENT_ID'), client_secret: env('DEXCOM_CLIENT_SECRET'), ...params}),
  });
  if (!res.ok) throw new Error(`Dexcom token request failed: ${res.status} ${(await res.text()).slice(0, 200)}`);
  return await res.json();
}
export async function saveTokens(db: SupabaseClient, uid: string, t: TokenResponse) {
  const {error} = await db.from('dexcom_tokens').upsert({
    user_id: uid, access_token: t.access_token, refresh_token: t.refresh_token,
    expires_at: new Date(Date.now() + (t.expires_in - 60) * 1000).toISOString(), updated_at: new Date().toISOString(),
  });
  if (error) throw error;
}
export const exchangeCode = (code: string) => tokenRequest({code, grant_type: 'authorization_code', redirect_uri: redirectUri()});

async function validAccessToken(db: SupabaseClient, uid: string): Promise<string> {
  const {data, error} = await db.from('dexcom_tokens').select('access_token, refresh_token, expires_at').eq('user_id', uid).single();
  if (error || !data) throw new Error('No Dexcom tokens for this user');
  if (new Date(data.expires_at).getTime() > Date.now()) return data.access_token;
  // Dexcom refresh tokens are single use: save the new pair straight away.
  const t = await tokenRequest({refresh_token: data.refresh_token, grant_type: 'refresh_token', redirect_uri: redirectUri()});
  await saveTokens(db, uid, t);
  return t.access_token;
}

// ---- Readings ----
type Egv = {systemTime: string; value: number | null; unit?: string; trend?: string | null; status?: string | null};
const dexTime = (d: Date) => d.toISOString().slice(0, 19); // Dexcom wants YYYY-MM-DDThh:mm:ss in UTC
const fromDexTime = (t: string) => new Date(t.endsWith('Z') ? t : t + 'Z');

/**
 * Where the first sync starts: 90 days back, or the account's first sensor reading if that is later,
 * so a new sensor wearer doesn't trigger months of empty requests. Dexcom's dataRange call says
 * when the account's readings begin; if it fails, the full 90 days are fetched instead.
 */
async function firstSyncStart(token: string, end: Date): Promise<Date> {
  const earliest = new Date(end.getTime() - FIRST_SYNC_DAYS * 864e5);
  try {
    const res = await fetch(`${apiBase()}/v3/users/self/dataRange`, {headers: {Authorization: `Bearer ${token}`}});
    if (!res.ok) return earliest;
    const body = await res.json() as {egvs?: {start?: {systemTime?: string}}};
    const first = body.egvs?.start?.systemTime;
    if (!first) return earliest;
    const t = fromDexTime(first);
    return Number.isNaN(t.getTime()) || t < earliest ? earliest : t;
  } catch {
    return earliest;
  }
}

export async function syncUser(db: SupabaseClient, uid: string): Promise<{saved: number; from: string}> {
  try {
    const token = await validAccessToken(db, uid);
    const {data: last} = await db.from('glucose_readings').select('measured_at').eq('user_id', uid).eq('source', 'dexcom_api')
      .order('measured_at', {ascending: false}).limit(1).maybeSingle();
    const end = new Date();
    let start = last ? new Date(new Date(last.measured_at).getTime() - 3600_000) : await firstSyncStart(token, end);
    const from = start.toISOString();
    let saved = 0;
    while (start < end) {
      const stop = new Date(Math.min(end.getTime(), start.getTime() + MAX_WINDOW_DAYS * 864e5));
      const res = await fetch(`${apiBase()}/v3/users/self/egvs?startDate=${dexTime(start)}&endDate=${dexTime(stop)}`,
        {headers: {Authorization: `Bearer ${token}`}});
      if (!res.ok) throw new Error(`Dexcom readings request failed: ${res.status} ${(await res.text()).slice(0, 200)}`);
      const body = await res.json() as {records?: Egv[]};
      const rows = (body.records ?? [])
        .filter(r => typeof r.value === 'number' && r.value > 0)
        .map(r => ({
          user_id: uid, source: 'dexcom_api', is_delayed: true, trend: r.trend ?? null,
          measured_at: fromDexTime(r.systemTime).toISOString(),
          mmol: Math.round(((r.unit === 'mmol/L' ? r.value! : r.value! / MGDL_PER_MMOL)) * 10) / 10,
        }))
        .filter(r => r.mmol > 0 && r.mmol < 40);
      for (let i = 0; i < rows.length; i += 500) {
        const {error} = await db.from('glucose_readings').upsert(rows.slice(i, i + 500), {onConflict: 'user_id,source,measured_at', ignoreDuplicates: true});
        if (error) throw error;
      }
      saved += rows.length;
      start = stop;
    }
    await db.from('connections').upsert({user_id: uid, provider: 'dexcom', status: 'connected', last_sync_at: end.toISOString(),
      detail: {last: {saved, from}}, updated_at: end.toISOString()});
    return {saved, from};
  } catch (e) {
    await db.from('connections').upsert({user_id: uid, provider: 'dexcom', status: 'error',
      detail: {error: e instanceof Error ? e.message : String(e)}, updated_at: new Date().toISOString()});
    throw e;
  }
}

export const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {status, headers: {...cors, 'Content-Type': 'application/json'}});

/** The signed-in user from the request's Authorization header, or null. */
export async function userFrom(req: Request): Promise<string | null> {
  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer /, '');
  if (!jwt) return null;
  const {data} = await admin().auth.getUser(jwt);
  return data.user?.id ?? null;
}
