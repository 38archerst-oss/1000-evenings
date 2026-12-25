-- Applied to staging with the Supabase MCP on 25 Dec 2026 (migration goals).
-- Goals the person sets, or copies from their doctor, so Insights, the coach and the weekly report have somewhere to
-- measure against. The app only ever suggests habit goals (walks, steps, sleep, finger-pricks, logging dinners);
-- glucose, HbA1c and weight numbers come only from the person or their doctor, and are labelled with who set them.
-- Private to the person.

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('walk_after_dinner', 'steps', 'sleep', 'morning_pricks', 'log_dinners',
    'morning_glucose', 'after_meal_glucose', 'hba1c', 'weight', 'custom')),
  -- Nights or readings a week, steps a day, hours a night, mmol/L (glucose, always stored in mmol/L), % or mmol/mol (HbA1c), kg.
  target numeric check (target is null or (target > 0 and target < 50000)),
  unit text check (unit is null or length(unit) <= 20),
  source text not null default 'me' check (source in ('me', 'doctor')),
  doctor_name text check (doctor_name is null or length(doctor_name) <= 80),
  note text check (note is null or length(note) <= 500),
  text text check (text is null or length(text) between 1 and 200),
  set_on date not null default current_date,
  review_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((kind = 'custom' and text is not null) or (kind <> 'custom' and target is not null))
);
-- One goal of each kind (any number of your own).
create unique index goals_one_per_kind on public.goals (user_id, kind) where kind <> 'custom';
create index goals_user on public.goals (user_id, created_at);
alter table public.goals enable row level security;
create policy "goals: own" on public.goals for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
