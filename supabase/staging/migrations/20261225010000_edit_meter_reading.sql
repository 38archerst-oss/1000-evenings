-- Applied to staging with the Supabase MCP on 25 Dec 2026 (migration edit_meter_reading).
-- Lets a person correct a saved finger-prick reading (time, number, meal tag) when the AI or they got it wrong.
-- The reading lives in two places, meter_readings and its point on the curve in glucose_readings; this function
-- changes both in one transaction. It runs as the caller, so the usual row level security applies.
-- The first time a reading is edited, the values as first saved are kept in ai_read.before_edit, next to what the AI
-- read (ai_read.reading), so we can see how often meter photos are misread and how.
alter table public.meter_readings add column edited_at timestamptz;

create or replace function public.edit_meter_reading(
  p_id uuid, p_measured_at timestamptz, p_glucose_mmol numeric, p_entered_value numeric, p_entered_unit text,
  p_out_of_range text, p_meal_marker text
) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v_control boolean;
begin
  if exists (select 1 from public.glucose_readings g
             where g.user_id = (select auth.uid()) and g.source = 'fingerprick' and g.measured_at = p_measured_at
               and g.meter_reading_id is distinct from p_id) then
    raise exception 'Another finger-prick reading is already saved at that exact time. Change the minute.' using errcode = 'P0001';
  end if;

  update public.meter_readings m set
    ai_read = case when m.edited_at is null
      then coalesce(m.ai_read, '{}'::jsonb) || jsonb_build_object('before_edit', jsonb_build_object(
        'measured_at', m.measured_at, 'glucose_mmol', m.glucose_mmol, 'entered_value', m.entered_value,
        'entered_unit', m.entered_unit, 'out_of_range', m.out_of_range, 'meal_marker', m.meal_marker))
      else m.ai_read end,
    measured_at = p_measured_at, glucose_mmol = p_glucose_mmol, entered_value = p_entered_value,
    entered_unit = p_entered_unit, out_of_range = p_out_of_range, meal_marker = p_meal_marker, edited_at = now()
  where m.id = p_id and m.user_id = (select auth.uid())
  returning m.is_control_solution into v_control;
  if not found then
    raise exception 'That reading could not be found.' using errcode = 'P0002';
  end if;

  if p_glucose_mmol is null or v_control then
    delete from public.glucose_readings where meter_reading_id = p_id;
  else
    update public.glucose_readings set measured_at = p_measured_at, mmol = p_glucose_mmol where meter_reading_id = p_id;
    if not found then
      insert into public.glucose_readings (user_id, measured_at, mmol, source, is_delayed, meter_reading_id)
      values ((select auth.uid()), p_measured_at, p_glucose_mmol, 'fingerprick', false, p_id);
    end if;
  end if;
end $$;

revoke execute on function public.edit_meter_reading from public, anon;
grant execute on function public.edit_meter_reading to authenticated;
