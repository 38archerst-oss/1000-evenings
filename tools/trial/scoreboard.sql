-- Phase 6 trial scoreboard (docs/staging-north-star.md, "How we'll know it worked").
-- Claude runs this on the staging project at each Sunday check-in. Read only.
-- Change the two dates in `period` to the week being checked (start inclusive, end exclusive).
with period as (
  select timestamptz '2026-12-28 00:00+11' as starts, timestamptz '2027-01-04 00:00+11' as ends
),
people as (
  select p.id, coalesce(p.display_name, 'unnamed') as name from public.profiles p
),
meal_stats as (
  select m.user_id,
    count(*) as meals,
    count(*) filter (where cardinality(m.photo_paths) > 0) as with_photo,
    -- "shows its curve": at least 70% of the 5-minute readings from 30 min before to 3 h after (42 slots)
    count(*) filter (where (select count(*) from public.glucose_readings g
        where g.user_id = m.user_id and g.source <> 'fingerprick'
          and g.measured_at between m.eaten_at - interval '30 minutes' and m.eaten_at + interval '3 hours') >= 30) as with_curve
  from public.meals m, period
  where m.eaten_at >= period.starts and m.eaten_at < period.ends
  group by m.user_id
),
cgm_days as (
  -- a day counts when Dexcom delivered at least 80% of its 288 readings by itself (the API or Health Connect, not a file import)
  select user_id, count(*) filter (where n >= 230) as full_days, max(last_at) as last_reading
  from (select g.user_id, date_trunc('day', g.measured_at at time zone 'Australia/Sydney') as d, count(*) as n, max(g.measured_at) as last_at
        from public.glucose_readings g, period
        where g.source in ('dexcom_api', 'health_connect') and g.measured_at >= period.starts and g.measured_at < period.ends
        group by 1, 2) x
  group by user_id
),
watch_days as (
  select a.user_id, count(*) filter (where a.steps is not null or a.sleep_minutes is not null) as days
  from public.activity_daily a, period
  where a.day >= (period.starts at time zone 'Australia/Sydney')::date and a.day < (period.ends at time zone 'Australia/Sydney')::date
  group by a.user_id
),
report as (
  select distinct on (user_id) user_id, week_start, created_at, read_at from public.weekly_reports order by user_id, week_start desc
),
fb as (
  select user_id, count(*) filter (where status = 'open') as open_reports, count(*) as all_reports from public.feedback group by user_id
)
select pe.name,
  coalesce(ms.meals, 0) as meals_logged,
  round(coalesce(ms.meals, 0) / 7.0, 1) as meals_per_day,                       -- 3 a day means nearly every meal
  round(100.0 * ms.with_photo / nullif(ms.meals, 0)) as pct_with_photo,
  round(100.0 * ms.with_curve / nullif(ms.meals, 0)) as pct_with_curve,        -- target 100
  coalesce(cd.full_days, 0) as dexcom_full_days_of_7,                          -- target 7, with no manual steps
  cd.last_reading as last_dexcom_reading,
  coalesce(wd.days, 0) as watch_days_of_7,
  (select c.status || ' (last sync ' || to_char(c.last_sync_at at time zone 'Australia/Sydney', 'DD Mon HH24:MI') || ')'
     from public.connections c where c.user_id = pe.id and c.provider = 'dexcom') as dexcom_connection,
  r.week_start as latest_report_week,
  r.read_at is not null as latest_report_read,
  coalesce(fb.open_reports, 0) as open_problem_reports
from people pe
left join meal_stats ms on ms.user_id = pe.id
left join cgm_days cd on cd.user_id = pe.id
left join watch_days wd on wd.user_id = pe.id
left join report r on r.user_id = pe.id
left join fb on fb.user_id = pe.id
order by pe.name;
