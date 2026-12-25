-- Applied to staging with the Supabase MCP on 25 Dec 2026 (migration body_and_blood_tests).
-- Body measurements (DEXA scans, smart scales through Health Connect, typed in) and blood test results, so the
-- person and the coach can see the whole picture. Private to the person: no family sharing yet (it would get its own
-- tick, off by default). Report photos go in their own private bucket; the AI reads only the results from them.

create table public.body_measurements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  measured_at timestamptz not null,
  source text not null check (source in ('dexa', 'health_connect', 'manual')),
  weight_kg numeric check (weight_kg is null or (weight_kg > 20 and weight_kg < 400)),
  body_fat_pct numeric check (body_fat_pct is null or (body_fat_pct > 1 and body_fat_pct < 75)),
  fat_mass_kg numeric check (fat_mass_kg is null or (fat_mass_kg >= 0 and fat_mass_kg < 300)),
  lean_mass_kg numeric check (lean_mass_kg is null or (lean_mass_kg > 0 and lean_mass_kg < 300)),
  -- Visceral fat as DEXA reports it: mass in grams (VAT mass) and area in cm².
  visceral_fat_g numeric check (visceral_fat_g is null or (visceral_fat_g >= 0 and visceral_fat_g < 20000)),
  visceral_fat_area_cm2 numeric check (visceral_fat_area_cm2 is null or (visceral_fat_area_cm2 >= 0 and visceral_fat_area_cm2 < 1000)),
  -- Fat % by region as printed (arms, legs, trunk, android, gynoid), and bone results kept as printed (not interpreted).
  regions jsonb not null default '{}',
  bone jsonb not null default '{}',
  provider text,
  note text,
  photo_paths text[] not null default '{}',
  ai_read jsonb,
  created_at timestamptz not null default now(),
  check (weight_kg is not null or body_fat_pct is not null or fat_mass_kg is not null or lean_mass_kg is not null or visceral_fat_g is not null)
);
-- One row per moment per route, so Health Connect weigh-ins can be re-synced without doubling (a later migration step,
-- body_measurements_unique, replaced a first partial index with this).
alter table public.body_measurements add constraint body_measurements_user_source_time unique (user_id, source, measured_at);
create index body_measurements_user_time on public.body_measurements (user_id, measured_at desc);
alter table public.body_measurements enable row level security;
create policy "body_measurements: own" on public.body_measurements for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- One pathology report (one collection date), and its results.
create table public.lab_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  collected_on date not null,
  lab text,
  note text,
  photo_paths text[] not null default '{}',
  ai_read jsonb,
  created_at timestamptz not null default now()
);
create index lab_reports_user_date on public.lab_reports (user_id, collected_on desc);
alter table public.lab_reports enable row level security;
create policy "lab_reports: own" on public.lab_reports for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create table public.lab_results (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.lab_reports(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  collected_on date not null,
  -- A standard key for common tests (hba1c, ldl, ...) so results line up over time; null for anything else.
  test_key text,
  name text not null check (length(name) between 1 and 120),
  value numeric,
  value_text text,          -- when the result isn't a plain number, such as "<0.5" or "Negative"
  unit text,
  ref_low numeric,
  ref_high numeric,
  ref_text text,            -- the lab's range exactly as printed
  flag text check (flag in ('H', 'L', 'HH', 'LL') or flag is null),
  check (value is not null or value_text is not null)
);
create index lab_results_user_test on public.lab_results (user_id, test_key, collected_on desc);
alter table public.lab_results enable row level security;
create policy "lab_results: own" on public.lab_results for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Private photos of DEXA and pathology reports, one folder per person, owner only.
insert into storage.buckets (id, name, public) values ('report-photos', 'report-photos', false) on conflict do nothing;
create policy "report photos: owner writes" on storage.objects for insert with check (bucket_id = 'report-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "report photos: owner reads" on storage.objects for select using (bucket_id = 'report-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "report photos: owner deletes" on storage.objects for delete using (bucket_id = 'report-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

alter table public.ai_calls drop constraint ai_calls_kind_check;
alter table public.ai_calls add constraint ai_calls_kind_check check (kind in ('analyse_meal', 'weekly_report', 'coach', 'read_meter', 'read_report'));
