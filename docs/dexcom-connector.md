# Dexcom connector (staging)

23 December 2026. How glucose gets from your Dexcom ONE+ into 1000 Evenings, and what's needed to switch it on.

## The three routes, all built

| Route | How it works | Delay | Status |
|---|---|---|---|
| **Dexcom API** | You sign in to Dexcom once in the app. Every 30 minutes the server fetches new readings | A few hours (Dexcom holds data back for apps) | Code written. Needs your Dexcom developer account, then deploying |
| **Health Connect** | If the Dexcom app shares glucose with Health Connect, the app reads it with steps and sleep | About 3 hours (G7; ONE+ still to check) | Works now, in the Android app |
| **Clarity CSV** | Export from Clarity, choose the file on the Me tab | Whatever you export | Works now |

When readings come from more than one route, the Today chart shows the most complete one, so the curve isn't doubled.

## Files

- `supabase/staging/functions/_shared/dexcom.ts`: sign-in link signing, token swap and refresh, fetching readings (`/v3/users/self/egvs`, at most 30 days per request), saving in mmol/L.
- **History:** the first connection brings in the last 90 days, in three 30-day requests. It starts later if `/v3/users/self/dataRange` shows the account's first reading is more recent, so a new sensor wearer doesn't trigger empty requests. After that, each sync fetches from the last saved reading (minus an hour, in case of late arrivals).
- `supabase/staging/functions/dexcom-auth`: start sign-in, Dexcom's redirect back, disconnect.
- `supabase/staging/functions/dexcom-sync`: "Sync now" from the app, and the 30-minute scheduled sync.
- `app/src/lib/dexcom.ts`: opens Dexcom's sign-in page in a Chrome tab. The tab closes itself when Dexcom sends it back to `thousandevenings://dexcom`.
- Tokens are stored in `dexcom_tokens`. No one can read that table from the app (row-level security with no policies); only the server functions can.

## What you need to do

1. **Create the developer account** at developer.dexcom.com (your sign-up), then **register an app**:
   - Name: 1000 Evenings Staging
   - Redirect URI: `https://edtkwbhrcftyzsidbvpz.supabase.co/functions/v1/dexcom-auth`
   - Copy the **Client ID** and **Client Secret**.
2. **Give the two values to the server, not to me in chat.** In the Supabase dashboard: staging project → Edge Functions → Secrets. Add:
   - `DEXCOM_CLIENT_ID`
   - `DEXCOM_CLIENT_SECRET`
   - `DEXCOM_API_BASE` = `https://sandbox-api.dexcom.com` for the first test
   - `CRON_SECRET` = any long random string
3. **Tell me when they're in.** I'll deploy the two functions and switch on the 30-minute schedule (below).

## Sandbox first, then real data

- **Sandbox:** Dexcom's test server with made-up users. Pick one from the dropdown on its sign-in page; no password is needed. It proves the whole chain works before real data is involved.
- **Real data:** a new app can read real accounts only for a few test users until Dexcom approves it. Two people (you and Dad) fits that. **To check in the developer portal:** which host serves Australian accounts. Dexcom runs separate servers for the US, Europe ("OUS", `api.dexcom.eu`) and Japan, and Australian accounts are likely on the European one. Change `DEXCOM_API_BASE` to switch; nothing in the code changes.

## The 30-minute schedule (run after deploying)

Runs in the staging database with pg_cron and pg_net. The secret comes from Vault, not from this file.

```sql
create extension if not exists pg_cron;
create extension if not exists pg_net;
select vault.create_secret('<same CRON_SECRET>', 'dexcom_cron_secret');
select cron.schedule('dexcom-sync', '*/30 * * * *', $$
  select net.http_post(
    url := 'https://edtkwbhrcftyzsidbvpz.supabase.co/functions/v1/dexcom-sync',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'dexcom_cron_secret')),
    body := '{}'::jsonb);
$$);
```

Deploy both functions with JWT checking turned off (`verify_jwt = false`). Dexcom's redirect carries no Supabase token, so each function checks the caller itself: a signed-in user, the cron secret, or a signed sign-in link that expires in 15 minutes.

## Wellness lines kept

- The app always says that the Dexcom app stays in charge of alarms.
- Readings are labelled as delayed (`is_delayed = true`).
- The Today chart shows Dexcom's default range, 3.9–10 mmol/L, as a calm band. It doesn't comment on a person's diabetes.
