// Small helpers shared by the staging edge functions: CORS, JSON replies, the service-role client and the caller's user id.
import {createClient, type SupabaseClient} from 'npm:@supabase/supabase-js@2.121.0';

export const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {status, headers: {...cors, 'Content-Type': 'application/json'}});

function env(name: string): string {
  const v = Deno.env.get(name);
  if (!v) throw new Error(`Missing secret ${name}`);
  return v;
}
export const admin = (): SupabaseClient =>
  createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), {auth: {persistSession: false}});

/** The signed-in user from the request's Authorization header, or null. */
export async function userFrom(req: Request): Promise<string | null> {
  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer /, '');
  if (!jwt) return null;
  const {data} = await admin().auth.getUser(jwt);
  return data.user?.id ?? null;
}
