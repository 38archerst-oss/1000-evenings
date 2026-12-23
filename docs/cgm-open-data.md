# What open CGM data says about meals

23 December 2026. 3,369 meals with a full 3 hours of glucose (`tools/cgm/analyse_meals.py`, results in `tools/cgm/derived/meal_responses.csv`), and all-day glucose for 385 people without diagnosed diabetes (`tools/cgm/analyse_daily.py`, results in `tools/cgm/derived/daily_profiles.csv`). The facts the coach uses are in `tools/cgm/coach_knowledge.md`.

## Data used, and why only these

Only datasets whose licence allows commercial use were used:

| Dataset | Who | Meals | Licence |
|---|---|---|---|
| BIG IDEAs Lab, PhysioNet v1.1.2 | 16 US adults, HbA1c 5.3–6.4 (normal-high and pre-diabetes), Dexcom G6 | 517 real meals with logged nutrients (307 "clean": 100+ kcal, no other food for 2 h) | ODC-By 1.0 |
| Hall et al. 2018, PLoS Biology | 30 US adults, healthy to pre-diabetes, Dexcom G4 | 161 standard breakfasts (cornflakes and milk, peanut butter sandwich, protein bar), each eaten twice | CC BY 4.0 |
| Shah et al. 2019, JAEB public dataset 559 | 201 healthy US people (129 adults, 72 aged 7–17), Dexcom G6, about 10 days each; only 4 Asian participants | 2,691 meals timed from paper diaries (no contents); 169 all-day profiles | JAEB terms: use allowed with the stated attribution (downloaded by the founder) |
| Colás et al. 2019, PLoS ONE | 208 Spanish adults at risk, without diabetes at the start (17 later developed type 2), Medtronic iPro, about 2 days each | No meals; all-day profiles (200 with HbA1c) | CC BY 4.0 |

Not used:
- **CGMacros:** CC BY-NC-SA, no commercial use. The permission email is drafted; it'll be used only if the authors say yes.
- **ShanghaiT1DM/T2DM:** no licence stated.
- **D1NAMO:** CC BY-SA, type 1 diabetes, 10 GB. Lower priority.

## Findings

**1. A typical meal raises glucose about 2 mmol/L, peaking about an hour later.** It was the same median in the normal and pre-diabetes groups (2.0 mmol/L, peak at 60 min).

**2. More carbs give a bigger rise, but it flattens out.**

| Carbs in the meal | Meals | Median rise (mmol/L) | Middle half |
|---|---|---|---|
| under 15 g | 50 | 0.7 | 0.2–1.6 |
| 15–30 g | 46 | 1.4 | 0.7–2.4 |
| 30–50 g | 67 | 1.9 | 1.0–3.0 |
| 50–80 g | 77 | 2.4 | 1.5–3.3 |
| 80 g or more | 67 | 2.4 | 1.7–3.7 |

**3. Carbs explain only a small part of the rise.**
- Correlation with the rise: carbs +0.32, sugar +0.26, fibre +0.13, calories +0.20, fat +0.06, protein +0.01.
- Adding protein, fat or fibre to a 30–80 g carb meal lowered the median rise from 2.4 to 2.1 mmol/L.

**4. People differ much more than meals do.**
- For the same three breakfasts, one person's average rise was 1.1 mmol/L and another's 6.1.
- Cornflakes and milk was the biggest riser (median 3.1, range 0.6–9.1). The protein bar came next (2.0), and the peanut butter sandwich was smallest (1.3).

**5. Repeats vary too.** The same person eating the same breakfast on two different days differed by a median of 0.9 mmol/L (71 pairs).

**6. Predicting a meal's rise is rough.** Each meal was predicted from all the other meals:

| Method | Mean error | Within 1 mmol/L |
|---|---|---|
| Same guess for everyone | 1.25 mmol/L | 48% |
| By carbs | 1.14 mmol/L | 53% |
| By carbs, adjusted for the person's other meals | 1.19 mmol/L | 51% |

The person's own history didn't help in BIG IDEAs, where the 12 people with enough meals had fairly similar responses. It probably matters more across a wider group, given the 1.1 to 6.1 spread in Hall 2018.

**7. All day, without diagnosed diabetes, glucose mostly stays between 3.9 and 7.8 mmol/L.**

| Group | People | Average | Time 3.9–7.8 | Time above 7.8 | Time above 10 |
|---|---|---|---|---|---|
| Colas, normal HbA1c (<5.7) | 69 | 5.5 | 95% | 1.2% | 0.0% |
| Colas, HbA1c 5.7–6.4 | 128 | 5.8 | 93% | 2.8% | 0.0% |
| BIG IDEAs, normal HbA1c | 8 | 6.1 | 92% | 6.1% | 0.2% |
| BIG IDEAs, HbA1c 5.7–6.4 | 8 | 6.4 | 84% | 15.0% | 2.5% |

Medians per person. BIG IDEAs reads higher than Colas: different sensors (Dexcom G6 against iPro), 10 days of free living against about 2, and different countries.

**8. In Colas, people who later developed type 2 spent about four times as long above 7.8 mmol/L:** 6.6% of the day against 1.7% (16 against 184 people, HbA1c 6.1 against 5.7). This is a research-group average, not a test. The app must never use it to tell anyone their diabetes risk.

**9. Healthy adults' meals (Shah 2019, 2,270 clean meals from 107 people).**

| Meal | Meals | Median rise | Middle half | Peak after | Peak above 7.8 |
|---|---|---|---|---|---|
| Breakfast | 575 | 1.7 | 0.9–2.5 | 48 min | 22% |
| Lunch | 529 | 2.0 | 1.1–2.9 | 62 min | 31% |
| Dinner | 555 | 1.8 | 0.9–2.8 | 72 min | 32% |
| Snack | 611 | 1.4 | 0.8–2.3 | 66 min | 25% |

"Clean" means nothing else was logged in the 2 hours before or after. A quarter to a third of meals in healthy adults briefly peak above 7.8 mmol/L, so one high post-meal reading means little.

**10. All-day glucose in healthy people (Shah 2019, 169 people).** Adults: average 5.5 mmol/L, 95% of the day at 3.9–7.8, 2.4% above 7.8, 1.5% below 3.9. Children aged 7–17: average 5.4, 96% at 3.9–7.8. By age, adults stayed at about 5.5 until 60. Over 60 it was 5.8, with 4.4% of the day above 7.8.

## What this means for 1000 Evenings

- **Carb estimates from photos are worth having,** but only as one input. A perfect carb count would still leave the rise uncertain by about ±1 mmol/L.
- **The coach should talk about what this person's glucose actually did,** and about patterns over repeats. It shouldn't promise what a meal will do.
- **Simple advice matches the data:** smaller carb portions, protein, vegetables or dhal with the rice, and watching sugary cereals and drinks.
- **These are mostly US diets.** Rice, roti, dhal and coconut curries aren't represented. That's why your own two weeks of sensor plus weighed meals, and later pilot users, matter more than any public dataset.

## Weak spots

- Mostly American and Spanish food, and very few Asian participants (4 of 201 in Shah 2019); self-logged meal times (a meal logged 15 minutes late shifts everything).
- Hall's curves start at the first reading of each meal file, which may be slightly before eating. Their peaks land later (about 80–85 min) than in BIG IDEAs.
- In BIG IDEAs, food items logged within 15 minutes are counted as one meal. Snacks under 100 kcal and meals followed by more food within 2 hours are left out of the main numbers.

## Redo it

1. Download into `tools/cgm/data/` (git-ignored):
   - BIG IDEAs: `Demographics.csv`, plus `Dexcom_NNN.csv` and `Food_Log_NNN.csv` for 001–016, from https://physionet.org/files/big-ideas-glycemic-wearable/1.1.2/ (check against its `SHA256SUMS.txt`).
   - Hall 2018: supporting file S15 (`s015.tsv`) from https://doi.org/10.1371/journal.pbio.2005143 (Figshare 6856388).
   - Shah 2019: the CGMND zip from https://public.jaeb.org/dataset/559 (form required), unpacked to `tools/cgm/data/shah2019/x/`.
   - Colas 2019: supporting file S1 zip from https://doi.org/10.1371/journal.pone.0225817 (Figshare 11398914), unpacked to `tools/cgm/data/colas2019/x/`.
2. Run `python3 tools/cgm/analyse_meals.py` and `python3 tools/cgm/analyse_daily.py`.
