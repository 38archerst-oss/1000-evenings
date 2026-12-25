-- Applied to staging with the Supabase MCP on 25 Dec 2026 (migration challenges).
-- Challenges: a habit goal with an end date (7 or 14 days from set_on), such as "walk after dinner on 5 of the next 7
-- nights". Progress counts from set_on to ends_on instead of the last 7 days. One active goal of each kind still
-- applies to ongoing goals only, so a challenge can run beside a goal of the same kind; the app stops two of the same
-- challenge running at once.
alter table public.goals add column ends_on date check (ends_on is null or ends_on >= set_on);
drop index public.goals_one_per_kind;
create unique index goals_one_per_kind on public.goals (user_id, kind) where kind <> 'custom' and ends_on is null;
