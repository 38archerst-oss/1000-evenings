# Draft: "Connecting your health data" (publish at launch)

Written 24 December 2026, held back until the app launches.

- `connect.html`: the help page. Goes to `landing/connect.html`.
- `home-page-faq.patch`: two FAQ answers ("Can it use my past Google Fit or Samsung Health data?", "Will it bring in my past Dexcom readings?"), a link under "Works with what you already have", and the sitemap entry. Apply from the project root with `git apply docs/website-drafts/connecting-data/home-page-faq.patch`.

Before publishing:
- Replace every "Planned" with what the app actually does by then. Built in staging on 24 Dec 2026 and already described as working: the Google Fit Takeout import (steps only) and the Health Connect past-data permission (up to a year). Still planned: the Samsung Health import.
- Check the Dexcom wording ("up to the last 90 days") still matches `FIRST_SYNC_DAYS` in `supabase/staging/functions/_shared/dexcom.ts`.
- Check the Samsung Health menu path ("Settings, then Download personal data") on a real phone.
- Add iPhone details once the Apple Health connection is built.
- Update "Last updated" on the page and `lastmod` in the sitemap.
