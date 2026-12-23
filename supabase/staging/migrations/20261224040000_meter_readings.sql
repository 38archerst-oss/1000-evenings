-- Applied to staging with the Supabase MCP on 24 Dec 2026 (migration meter_readings).
-- Finger-prick meter readings with everything common meters show (see tools/meters/meters.md).
-- The glucose itself also goes into glucose_readings (source 'fingerprick') so it sits on the same curves.
-- Insulin doses that some meters log are deliberately not stored: the app does not record medicine.
create table public.meter_readings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  measured_at timestamptz not null,
  glucose_mmol numeric check (glucose_mmol is null or (glucose_mmol > 0 and glucose_mmol < 40)),
  entered_value numeric,
  entered_unit text not null default 'mmol/L' check (entered_unit in ('mmol/L', 'mg/dL')),
  out_of_range text check (out_of_range in ('HI', 'LO')),
  ketone_mmol numeric check (ketone_mmol is null or (ketone_mmol >= 0 and ketone_mmol < 10)),
  meal_marker text check (meal_marker in ('before_meal', 'after_meal', 'fasting', 'bedtime', 'other')),
  is_control_solution boolean not null default false,
  range_indicator text,
  tags text[] not null default '{}',
  meter_brand text,
  meter_model text,
  screen_time text,
  note text,
  photo_paths text[] not null default '{}',
  ai_read jsonb,
  created_at timestamptz not null default now(),
  check (glucose_mmol is not null or out_of_range is not null or ketone_mmol is not null)
);
create index meter_readings_user_time on public.meter_readings (user_id, measured_at desc);
alter table public.meter_readings enable row level security;
create policy "meter_readings: read own or shared" on public.meter_readings for select using (public.can_view(user_id, 'glucose'));
create policy "meter_readings: insert own" on public.meter_readings for insert with check (user_id = (select auth.uid()));
create policy "meter_readings: update own" on public.meter_readings for update using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "meter_readings: delete own" on public.meter_readings for delete using (user_id = (select auth.uid()));

alter table public.glucose_readings add column meter_reading_id uuid references public.meter_readings(id) on delete cascade;

-- Averages a meter shows (7, 14, 30 or 90 days), kept as the meter reported them.
create table public.meter_averages (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  seen_at timestamptz not null default now(),
  days integer not null check (days > 0 and days <= 365),
  glucose_mmol numeric not null,
  readings integer,
  meal_marker text,
  meter_brand text,
  photo_paths text[] not null default '{}'
);
alter table public.meter_averages enable row level security;
create policy "meter_averages: read own or shared" on public.meter_averages for select using (public.can_view(user_id, 'glucose'));
create policy "meter_averages: write own" on public.meter_averages for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Private photos of meter screens, one folder per person.
insert into storage.buckets (id, name, public) values ('meter-photos', 'meter-photos', false) on conflict do nothing;
create policy "meter photos: owner writes" on storage.objects for insert with check (bucket_id = 'meter-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "meter photos: owner or shared reads" on storage.objects for select using (bucket_id = 'meter-photos' and public.can_view(((storage.foldername(name))[1])::uuid, 'glucose'));
create policy "meter photos: owner deletes" on storage.objects for delete using (bucket_id = 'meter-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Remember each person's preferred unit.
alter table public.profiles add column glucose_unit text not null default 'mmol/L' check (glucose_unit in ('mmol/L', 'mg/dL'));

alter table public.ai_calls drop constraint ai_calls_kind_check;
alter table public.ai_calls add constraint ai_calls_kind_check check (kind in ('analyse_meal', 'weekly_report', 'coach', 'read_meter'));
