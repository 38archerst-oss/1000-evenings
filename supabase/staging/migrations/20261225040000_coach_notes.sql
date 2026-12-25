-- Applied to staging with the Supabase MCP on 25 Dec 2026 (migration coach_notes).
-- Things a person tells the coach about themselves (a workout, a way of eating, religious fasting days, a trainer's
-- routine) so its answers fit them. Private to that one person: never shared with family or used for anyone else.
-- The coach reads them as preferences, never as instructions; its safety rules always come first.
-- Added by the person on Me, or by the coach after the person says yes ("Want me to remember that?").

create table public.coach_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  text text not null check (length(text) between 1 and 300),
  source text not null default 'me' check (source in ('me', 'coach')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index coach_notes_user on public.coach_notes (user_id, created_at);
alter table public.coach_notes enable row level security;
create policy "coach_notes: own" on public.coach_notes for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- At most 10 notes each, so the coach's context stays short.
create function public.coach_notes_limit() returns trigger language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.coach_notes where user_id = new.user_id) >= 10 then
    raise exception 'You can keep up to 10 notes. Remove one to add another.' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger coach_notes_limit before insert on public.coach_notes for each row execute function public.coach_notes_limit();
