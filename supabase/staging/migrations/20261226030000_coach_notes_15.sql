-- Applied to staging with the Supabase MCP on 26 Dec 2026 (migration coach_notes_15).
-- Up to 15 notes each (was 10), and up to 500 characters a note (was 300), so related notes can be combined into one.
alter table public.coach_notes drop constraint coach_notes_text_check;
alter table public.coach_notes add constraint coach_notes_text_check check (length(text) between 1 and 500);

create or replace function public.coach_notes_limit() returns trigger language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.coach_notes where user_id = new.user_id) >= 15 then
    raise exception 'You can keep up to 15 notes. Combine or remove one to add another.' using errcode = 'check_violation';
  end if;
  return new;
end $$;
