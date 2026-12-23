-- Applied to staging with the Supabase MCP on 24 Dec 2026 (migrations dexcom_sync_schedule and
-- fix_check_cron_secret_param, combined here).
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- A random secret made inside the database; nobody types or sees it.
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'dexcom_cron_secret') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'dexcom_cron_secret',
      'Sent by the 30-minute Dexcom sync schedule to the dexcom-sync function');
  end if;
end $$;

-- Lets the dexcom-sync function check a secret without being able to read it.
-- $1, not the parameter name: vault.decrypted_secrets has its own "secret" column.
create or replace function public.check_cron_secret(secret text)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'dexcom_cron_secret' and decrypted_secret = $1);
$$;
revoke all on function public.check_cron_secret(text) from public, anon, authenticated;
grant execute on function public.check_cron_secret(text) to service_role;

select cron.schedule('dexcom-sync', '*/30 * * * *', $job$
  select net.http_post(
    url := 'https://edtkwbhrcftyzsidbvpz.supabase.co/functions/v1/dexcom-sync',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'dexcom_cron_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000);
$job$);
