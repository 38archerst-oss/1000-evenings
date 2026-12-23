# North star: the family staging app

Agreed 23 December 2026.

> **You and your dad use the full 1000 Evenings app every day for 2–4 weeks, on your own Android phones, while both wearing a Dexcom ONE+.**
>
> - **Coming in automatically:** steps, sleep, heart rate and workouts from your Galaxy Watch and phones, and glucose from the Dexcom.
> - **Logged by you:** every meal, as a photo.
> - **What the app shows:** what each meal and walk did to your glucose, a weekly report, and a coach that knows your numbers.
> - **Sharing:** each of you can choose to share with the other.

Everything below serves that sentence. Anything that doesn't is left for after the test.

## Who and what

| | You | Dad |
|---|---|---|
| Phone | Android | Android |
| Watch | — | Samsung Galaxy Watch (Samsung Health) |
| CGM | Dexcom ONE+ | Dexcom ONE+ |
| Diabetes | No (test user #1) | Yes. The app stays wellness-only: it never replaces the Dexcom alarms and never comments on medicine |

## How the data gets in

- **Watch and phone activity (steps, sleep, heart rate, workouts):**
  - Samsung Health and Google Fit both write to **Health Connect**, Android's shared health store.
  - The app reads Health Connect.
  - Google has closed the old Google Fit API to new apps since May 2024, so Health Connect is the only route.
- **Dexcom glucose, three routes:**
  1. **Dexcom API v3, the main route.** Each of you signs in to your Dexcom account once. Our server pulls readings every 30 minutes. Data arrives some hours late, which is fine for reviewing meals.
  2. **Health Connect, if the ONE+ app writes there.** To check on day one: the G7 app does, 3 hours late.
  3. **Clarity CSV upload,** the fallback that always works.
- **Meals:** a photo in the app goes to the `analyse-meal` function. Claude estimates the meal with the prompt versions in `tools/meal-ai`, then you confirm or correct it.

## What "full app experience" includes for this test

- **Today:** today's glucose curve, watch stats and meals at a glance.
- **Log:** meal photo with the AI estimate and a one-tap confirm, plus finger-prick entry and notes.
- **Insights (in-app analytics):**
  - each meal's glucose curve: rise, peak time, time back;
  - walks and workouts against glucose;
  - foods ranked by how much they raised glucose;
  - daily and weekly trends;
  - a weekly report written by Claude.
- **Coach:** chat that knows your numbers, using `tools/cgm/coach_knowledge.md` and its safety lines.
- **Family:** invite each other, choose what to share, and see the other's day if they allow it.
- **Me:** connections (Health Connect, Dexcom), profile, export and delete data.
- **Product usage stats:** PostHog, counting screens and actions only. No readings, meals, photos or names are sent to it.

## Not in this test

- iPhone and Apple Health.
- App store release and subscriptions.
- Other CGM brands.
- Barcode scanning.
- Marketing.

## Build order

Each phase ends with something you can open on your phone.

| Phase | What gets built | You can then |
|---|---|---|
| 1. Shell | React + TypeScript + Capacitor app with the 1000 Evenings look (Astryx theme). A separate Supabase staging project in Sydney. Google sign-in. Database tables with row-level security. Android test build | Install the app, sign in, see empty screens |
| 2. Data in | Health Connect sync (activity, sleep, heart rate, workouts, glucose). Dexcom API connector with server-side polling. Clarity CSV import | See your real steps, workouts and Dexcom curve in the app |
| 3. Meals | Camera, then `analyse-meal`, then confirm and edit, then save | Photograph meals and see them on your glucose curve |
| 4. Insights | Meal and exercise response metrics (from `tools/cgm/analyse_meals.py`), foods ranked, trends, Sunday report | See what each meal and walk did, and read a weekly report |
| 5. Coach and family | Coach chat with safety lines, family invites and sharing, PostHog | Ask the coach about your week, and share with your dad |
| 6. Test run | Fix what the two of you find, then 2–4 weeks of daily use | Use it for real |

## What you'll need to do (when the phase gets there)

- **Phase 1:** approve creating a second Supabase project for staging. The free tier allows two.
- **Phase 2:**
  - Create a Dexcom developer account at developer.dexcom.com. The sign-up is yours to do.
  - On both phones, turn on Health Connect sharing in Samsung Health, Google Fit and the Dexcom ONE+ app.
- **Phase 1–2:** install the test app from a link (direct APK; no Play Store account needed for two people).
- **Before your dad's data goes in:**
  - Talk him through what's collected and where it lives (Supabase, Sydney).
  - Explain that he can delete it any time, and that he keeps following his own care team and the Dexcom alarms.

## How we'll know it worked

After 2 weeks of daily use:
- At least 80% of meals are photographed.
- Dexcom and watch data arrive without manual steps.
- Every meal shows its glucose curve.
- You both read the weekly report.
- You can each name one change you made because of what the app showed.
