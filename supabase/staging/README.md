# Staging database (Supabase project `1000-evenings-staging`, ref edtkwbhrcftyzsidbvpz, Sydney)

Applied with the Supabase MCP on 23 Dec 2026:
1. `core_schema`: profiles, family_links, glucose_readings, activity_daily, workouts, meals, connections,
   dexcom_tokens (server only), the `can_view` sharing check, `accept_family_invite`, the sign-up trigger,
   and the private `meal-photos` storage bucket. Row-level security on every table.
2. `lock_signup_trigger_function`: revoke direct execution of `handle_new_user`.

List the applied migrations with the Supabase MCP `list_migrations` tool (project edtkwbhrcftyzsidbvpz).

## Edge functions (phase 2, not deployed yet)

`functions/dexcom-auth` and `functions/dexcom-sync` share `functions/_shared/dexcom.ts`. Setup, secrets and the
30-minute schedule are in `docs/dexcom-connector.md`. Deploy both with `verify_jwt = false`; they check the caller themselves.
