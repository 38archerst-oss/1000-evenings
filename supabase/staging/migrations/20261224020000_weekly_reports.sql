-- Applied to staging with the Supabase MCP on 24 Dec 2026 (migrations weekly_reports and weekly_report_schedule).
-- The Sunday report: AI-written words plus the stored numbers they came from (the numbers never come from the model).
create table public.weekly_reports (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  week_start date not null,
  week_end date not null,
  summary text not null,
  focus text,
  numbers jsonb not null,
  model text,
  created_at timestamptz not null default now(),
  unique (user_id, week_start)
);
alter table public.weekly_reports enable row level security;
create policy "weekly_reports: read own" on public.weekly_reports for select using (user_id = (select auth.uid()));
create policy "weekly_reports: delete own" on public.weekly_reports for delete using (user_id = (select auth.uid()));

alter table public.ai_calls drop constraint ai_calls_kind_check;
alter table public.ai_calls add constraint ai_calls_kind_check check (kind in ('analyse_meal', 'weekly_report'));

-- Sundays 08:00 UTC = 7 pm Sydney in summer (AEDT), 6 pm in winter (AEST). Same Vault secret as the Dexcom sync.
select cron.schedule('weekly-report', '0 8 * * 0', $job$
  select net.http_post(
    url := 'https://edtkwbhrcftyzsidbvpz.supabase.co/functions/v1/weekly-report',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'dexcom_cron_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000);
$job$);
