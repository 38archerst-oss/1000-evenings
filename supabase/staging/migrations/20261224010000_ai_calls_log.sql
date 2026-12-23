-- Applied to staging with the Supabase MCP on 24 Dec 2026 (migration ai_calls_log).
-- One row per AI call, for the daily limit and for watching cost. No health data in here.
create table public.ai_calls (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('analyse_meal')),
  model text,
  prompt_version text,
  input_tokens integer,
  output_tokens integer,
  cache_read_tokens integer,
  ok boolean not null default true,
  created_at timestamptz not null default now()
);
create index ai_calls_user_day on public.ai_calls (user_id, created_at desc);
alter table public.ai_calls enable row level security;
-- People can see their own usage; only the server writes.
create policy "ai_calls: read own" on public.ai_calls for select using (user_id = (select auth.uid()));
