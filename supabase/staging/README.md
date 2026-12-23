# Staging database (Supabase project `1000-evenings-staging`, ref edtkwbhrcftyzsidbvpz, Sydney)

Applied with the Supabase MCP on 23 Dec 2026:
1. `core_schema`: profiles, family_links, glucose_readings, activity_daily, workouts, meals, connections,
   dexcom_tokens (server only), the `can_view` sharing check, `accept_family_invite`, the sign-up trigger,
   and the private `meal-photos` storage bucket. Row-level security on every table.
2. `lock_signup_trigger_function`: revoke direct execution of `handle_new_user`.

List the applied migrations with the Supabase MCP `list_migrations` tool (project edtkwbhrcftyzsidbvpz).

3. `dexcom_sync_schedule` + `fix_check_cron_secret_param` (24 Dec 2026): pg_cron and pg_net, a Vault secret made in the
   database, `check_cron_secret`, and the 30-minute `dexcom-sync` job. Copy in `migrations/20261224000000_dexcom_sync_schedule.sql`.

## Edge functions (deployed 24 Dec 2026)

`functions/dexcom-auth` and `functions/dexcom-sync` share `functions/_shared/dexcom.ts`, both with `verify_jwt = false`
(they check the caller themselves). When deploying through the MCP, upload `_shared/dexcom.ts` next to `index.ts` and change
the import to `./_shared/dexcom.ts`; the Supabase CLI handles the `../_shared` layout as it is. Setup is in `docs/dexcom-connector.md`.
