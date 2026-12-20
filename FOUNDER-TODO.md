# 1000 Evenings: founder to-do list

Claude keeps this file up to date. Tick items as you go (`[x]`).
Regulatory and legal work waits until the product is working ("roadworthy"), as agreed on 20 Dec 2026.

Reference documents:
- Business plan: https://claude.ai/artifact/2teB3aVLRWbfppQgY2j4Ry (PDF: `1000-Evenings-Business-Plan.pdf`)
- Technical plan: https://claude.ai/artifact/DWCoWW1LjPqGoKgz5Z5L8a (PDF: `1000-Evenings-Technical-Plan.pdf`)

---

## The build, step by step

| Step | What happens | Who | When |
|---|---|---|---|
| 1 | Project setup: code repository, folders, Supabase project in Sydney | Claude, with your accounts | Week 1 |
| 2 | Landing page with waitlist on 1000evenings.com | Claude builds, you approve wording | Weeks 1–2 |
| 3 | AI accuracy test: run your weighed meal photos through Claude and score the results | You photograph, Claude builds the test | Weeks 2–4 |
| 4 | Interviews with 15–20 people | You talk, Claude writes the questions | Jan 2027 |
| 5 | WhatsApp pilot helper: a private page where you drop in a photo and get a draft coach reply | Claude | Feb 2027 |
| 6 | 4-week WhatsApp pilot with 10–15 people | You | Feb–Mar 2027 |
| 7 | Foundations: login, database, onboarding, Today tab, manual readings | Claude, you test | Apr 2027 |
| 8 | Meals and AI: camera, meal analysis, barcode, meter photo, reminders, coach | Claude, you test | May 2027 |
| 9 | Phone apps, watch and exercise data, file imports, weekly report, subscriptions | Claude, you test on your devices | Jun 2027 |
| 10 | Beta with pilot users on TestFlight and Google Play testing | You run it, Claude fixes | Jul 2027 |
| 11 | Regulatory, legal and security reviews (see "Before public launch") | You, with paid experts | Once the beta is solid |
| 12 | Public launch in Australia | Both | After step 11 |
| 13 | CGM brand connectors, Glucose Sprint, family mode | Claude, you test | After launch |

---

## Needed from you to start (step 1–3)

### Accounts (you create these; Claude never handles your passwords or keys)
- [x] **GitHub account**: `38archerst-oss`
- [x] **Supabase**: owned by 1000 Autumns Pty Ltd.
- [ ] Approve creating the Supabase project in the Sydney region (free plan to start).
- [ ] **Anthropic API key** at console.anthropic.com. Add a small credit (US$10 is plenty for testing). You'll paste the key into Supabase's secrets yourself; Claude will show you where.
- [x] **Name and domain**: 1000 Evenings, on `1000evenings.com` (chosen 20 Dec 2026). No Australian trade mark clash found.
- [ ] Rename the Supabase organisation from "1000 Summers" to "1000 Evenings" (Supabase dashboard → Organization settings).
- [ ] Create an empty **private** GitHub repository named `1000-evenings` under `38archerst-oss` (no README, no licence). The local repository is ready to push.
- [ ] Add this computer's SSH key to GitHub so Claude can push: run `cat ~/.ssh/id_ed25519.pub`, copy the line, and paste it at GitHub → Settings → SSH and GPG keys → New SSH key.
- [ ] **Business email** for the app, e.g. hello@ on the chosen domain (needed for store accounts and the waitlist).
- [ ] **Netlify**: already connected. Confirm it's fine to host the landing page there.
- [ ] **Sentry and PostHog**: already connected. Nothing to do yet.

### Information
- [ ] Which **phone** you use (iPhone or Android, and model).
- [ ] Which **watch** you have, if any.
- [ ] Which **glucose meter** and/or **CGM** you have, if any.
- [x] **Business entity**: 1000 Autumns Pty Ltd
- [ ] How many **hours a week** you can give the build (the plan assumes about 15).

### Material for the accuracy test (step 3)
- [ ] A **kitchen scale**.
- [ ] Photos of **100 meals** you or family actually eat, each with what went in and the weights (rice, dal, curries, roti, short eats, sweets, drinks). Claude will give you a simple form to fill in.
- [ ] A list of the **30–50 dishes** your community eats most, with regional names (Sinhala, Tamil, Hindi etc.).

### Optional but helpful
- [ ] An **export of your own glucose readings** (meter app or CGM CSV) so Claude can build and test the file import with real data.
- [ ] Apply for **Dexcom developer access** at developer.dexcom.com (free; sandbox first, then Limited Access for 5 real users).

---

## Phase 0: prove demand (Jan–Mar 2027)
- [ ] Approve landing page wording and price shown.
- [ ] Share the landing page with your community and track sign-ups (pass mark: 8% of visitors).
- [ ] Line up 15–20 interviewees (friends, family, temple, community groups).
- [ ] Run the interviews with Claude's question sheet; note answers.
- [ ] Pick 10–15 pilot users from the waitlist.
- [ ] Get each pilot user to agree to a simple consent note (Claude will draft it). Exclude anyone on insulin or sulfonylureas unless their GP agrees.
- [ ] Run the 4-week WhatsApp pilot; ask about paying A$99 at the end (pass mark: 30% say yes).
- [ ] Decide: go ahead with the full build, adjust, or stop.

## Build phases (Apr–Jul 2027)
- [ ] **Apple Developer Program** (US$99 a year), when phone builds start (about June).
- [ ] **Google Play developer account** (US$25 one-off), same time.
- [ ] Test each new piece on your phone and watch as Claude finishes it.
- [ ] Do a real-world week: log your own meals, readings and workouts in the app.
- [ ] **RevenueCat** account, when subscriptions are added.
- [ ] Recruit 10–20 beta testers (pilot users first).
- [ ] Buy test kit if needed: a second phone (the other platform), 1–2 CGM sensors, a Bluetooth meter.

## Before public launch (deferred until the product is roadworthy)
- [ ] Regulatory consultant review of the app, store listing and marketing against TGA wellness rules (A$2,500–5,000).
- [ ] Lawyer: privacy policy, terms, health-data consent, overseas AI processing disclosure (A$2,000–4,000).
- [ ] Clinical adviser: confirm safety thresholds (below 4.0 / above 15.0 mmol/L) and coaching rules.
- [ ] Outside security review (A$1,500–4,000).
- [ ] Insurance quotes: professional indemnity and cyber.
- [ ] Trade mark "1000 Evenings" with IP Australia (about A$380 per class, 2–3 classes).
- [ ] Dietitian to review food library and a sample of coach replies.

## After launch
- [ ] Decide which CGM brand to connect next, based on what users ask for.
- [ ] Monthly: review AI costs, sign-ups, and users still active after 3 months.

---

## Done
- [x] Spec reviewed and repositioned as a wellness app (20 Dec 2026)
- [x] Business plan with competition section (20 Dec 2026)
- [x] Technical plan with architecture, CAPEX and OPEX (20 Dec 2026)
- [x] Name chosen: 1000 Evenings; plans renamed and given a dusk look (20 Dec 2026)
- [x] Local git repository created with the planning docs (20 Dec 2026)
- [x] Design tools installed: Hallmark, Unslop, Astryx, Hairline; 21st.dev MCP configured (needs `API_KEY_21ST`)
