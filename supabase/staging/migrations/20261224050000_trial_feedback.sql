-- Applied to staging with the Supabase MCP on 24 Dec 2026 (migration trial_feedback).
-- Phase 6 test run: problem reports from the app, and when each weekly report was first opened (for the trial scoreboard).

create table public.feedback (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null default 'problem' check (kind in ('problem', 'idea')),
  screen text not null check (screen in ('today', 'log', 'coach', 'insights', 'me', 'other')),
  message text not null check (length(message) between 1 and 2000),
  app_info jsonb not null default '{}'::jsonb,       -- app build and screen size only, never health data
  status text not null default 'open' check (status in ('open', 'fixed', 'wont_fix')),
  created_at timestamptz not null default now()
);
create index feedback_user_time on public.feedback (user_id, created_at desc);
alter table public.feedback enable row level security;
create policy "feedback: add own" on public.feedback for insert with check (user_id = (select auth.uid()));
create policy "feedback: read own" on public.feedback for select using (user_id = (select auth.uid()));

-- Weekly reports: when the owner first opened it. Set only through mark_report_read, so the report text stays server-written.
alter table public.weekly_reports add column read_at timestamptz;

create function public.mark_report_read(report_id bigint) returns void
language sql security definer set search_path = '' as $$
  update public.weekly_reports set read_at = coalesce(read_at, now())
  where id = report_id and user_id = (select auth.uid());
$$;
revoke all on function public.mark_report_read(bigint) from public, anon;
grant execute on function public.mark_report_read(bigint) to authenticated;
