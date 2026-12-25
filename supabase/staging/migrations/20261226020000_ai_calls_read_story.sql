-- "Bring in what another AI knows" (read-story function) logs its AI calls like the other readers.
alter table public.ai_calls drop constraint ai_calls_kind_check;
alter table public.ai_calls add constraint ai_calls_kind_check check (kind = any (array['analyse_meal','weekly_report','coach','read_meter','read_report','read_story']));
