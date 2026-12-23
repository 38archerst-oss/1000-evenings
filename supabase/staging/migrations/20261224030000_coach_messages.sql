-- Applied to staging with the Supabase MCP on 24 Dec 2026 (migration coach_messages).
-- The coach conversation. Only the server writes (after checking the caller); people read and delete their own.
create table public.coach_messages (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (length(content) between 1 and 8000),
  created_at timestamptz not null default now()
);
create index coach_messages_user_time on public.coach_messages (user_id, created_at desc);
alter table public.coach_messages enable row level security;
create policy "coach_messages: read own" on public.coach_messages for select using (user_id = (select auth.uid()));
create policy "coach_messages: delete own" on public.coach_messages for delete using (user_id = (select auth.uid()));

alter table public.ai_calls drop constraint ai_calls_kind_check;
alter table public.ai_calls add constraint ai_calls_kind_check check (kind in ('analyse_meal', 'weekly_report', 'coach'));
