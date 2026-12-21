# Step 3: AI meal-photo accuracy test, research and plan

Researched 21 December 2026. Sources are linked; figures come from the cited papers and sites.

## 1. What the research says about AI photo estimates

| Study | What was tested | Key result |
|---|---|---|
| Fridolfsson et al., *Current Developments in Nutrition*, 2025 ([PMC12513282](https://pmc.ncbi.nlm.nih.gov/articles/PMC12513282/)) | ChatGPT-4o, Claude 3.5 Sonnet, Gemini 1.5 Pro on 52 weighed meal photos | Energy error about **36%** (MAPE) for ChatGPT and Claude; Gemini much worse. **All models under-estimate, more so as portions get bigger.** |
| Nakagawa & Yamamoto, *Nutrients*, 2026 ([PMC13306177](https://pmc.ncbi.nlm.nih.gov/articles/PMC13306177/)) | Claude Haiku 4.5, Sonnet 4.6, Opus 4.6 on 3 datasets (Japanese meals, US SNAPMe meals, packaged foods) | **Sonnet and Opus far better than Haiku; Sonnet ≈ Opus.** A prompt telling the model to judge visually (not read text in the photo) helped, but only on the stronger models. Packaged foods estimated better than meals. |
| Li, arXiv 2610.26538, Oct 2026 | 8 current models incl. **Claude Haiku, Sonnet and Opus 5.5** on 802 meals with weighed intake | Average error can look small while **individual meals are often far off**. **Protein was under-estimated by every model.** Higher reasoning effort only helped the smallest model. |
| Nakagawa & Yamamoto, 26-model study, Oct 2026 | Effect of dish name, crop, persona and portion wording | Models **anchor on the identified dish** and only partly adjust for the visible amount. Recommendation: show the identified dish so the user can correct it, **calibrate with a ratio measured on reference meals**, and keep portion wording out of the prompt. |
| Gravellier et al. (Stanford), 2026 ([PMC13738896](https://pmc.ncbi.nlm.nih.gov/articles/PMC13738896/)) | Multimodal LLMs for diabetes | Carbohydrate error averaged **13.3 g**; only **57% of meals within ±10 g**. |
| Sterling et al., 2026 ([PMC13483877](https://pmc.ncbi.nlm.nih.gov/articles/PMC13483877/)) | 10 vision models, accuracy vs cost | Gemini 3.0 Flash best on calories (MAE 80.7 kcal); Gemini 3.1 Flash Lite good value. |

**What this means for 1000 Evenings**
1. **Test Sonnet 5.5, not only Haiku 5.5.** The evidence says the small model is clearly worse at this task. Sonnet raises AI cost per meal photo from about US$0.0005 to about US$0.009 (around US$0.80 a month for a heavy Plus user), still affordable at A$8.50 net revenue per user. The test decides.
2. **Expect about 30–40% error before any tuning.** Our pass mark (calories within 25% on 70% of meals) is ambitious; it is reachable only with the fixes below.
3. **Build the fixes in:** the user confirms the dish and portion (the biggest gain); a calibration factor measured on our own reference meals; a correction for protein, which every model under-counts; never claim precision (show ranges).
4. **Never use it for insulin dosing.** Carb errors of 10–15 g are normal. This reinforces the wellness positioning.
5. **No published test covers South Asian home cooking.** Our own 100-meal set is genuinely new and worth keeping private as a product asset.

## 2. Nutrient databases for the right answers

| Source | Covers | Access |
|---|---|---|
| [Sri Lankan Food Composition Database](https://www.foodcompositiondb.lk/) (Opatha et al., 2025) | 243 foods incl. **ready-to-eat mixed dishes** (rice and curry, kottu, chicken curry, devilled dishes), 30 nutrients | Free website; paper on ScienceDirect |
| [Sri Lanka Food Composition Table 2021](https://www.fao.org/food-composition/tables-and-databases/detail/(sri-lanka--2021)-sri-lanka-food-composition-table/en) (via FAO) | Raw foods | PDF and electronic file |
| [Indian Food Composition Tables 2017](https://ifct2017.github.io/) (NIN) | 528 key Indian foods, 151 nutrients | Free, open data on GitHub |
| Indian Nutrient Databank (INDB) | Cooked Indian recipes | Published dataset; needs checking for licence |
| Australian Food Composition Database (FSANZ AFCD) | Australian foods and products | **Available to Claude now** through the Firecrawl data library |
| USDA FoodData Central, Canadian Nutrient File, NEVO (NL), MyFoodData | General foods, many recipes | **Available to Claude now** |
| Open Food Facts | Packaged products by barcode | **Available to Claude now**; also the app's barcode source |

## 3. Public photo datasets for a pre-test

| Dataset | What it is | Use |
|---|---|---|
| [SNAPMe](https://github.com/JulesLarke-USDA/SNAPMe) (USDA) | ~1,400 real US meal photos with food records | Quick pre-test to compare Haiku vs Sonnet on known answers, before your own photos |
| [Nutrition5k](https://github.com/google-research-datasets/nutrition5k) (Google) | ~5,000 cafeteria plates with weighed ingredients | Second benchmark; Western food only |
| Kaggle "Indian Food Nutritional Values" | 250+ Indian dishes, nutrients only (no photos) | Cross-check values |

Licences of SNAPMe and Nutrition5k to be confirmed before use. Neither covers South Asian home cooking, so they only tell us which model to bet on.

## 4. The test, step by step

1. **Pre-test (Claude, about an hour of AI time, under US$5):** run 100 SNAPMe photos through Haiku 5.5 and Sonnet 5.5 with our meal schema. Pick the model and prompt.
2. **Your meals (you):** 100 home-cooked meals over 2–3 weeks. For each: a photo from above and one at an angle, every ingredient weighed raw or cooked, the recipe and the serving size. Claude provides a simple form.
3. **Right answers (Claude):** calculate each meal's nutrients from the Sri Lankan, Indian and Australian databases above.
4. **Scoring:** calories within ±25%, carbs within ±10 g and ±15 g, protein bias, error by portion size, and how much a user portion correction improves it.
5. **Calibration:** measure the average ratio between estimate and truth and apply it in the app.
6. **Dietitian check (paid, later):** review 20 meals and the coaching lines.

## 5. Connectors and plugins

- **Already working:** Firecrawl (web, research papers and the data library with AFCD, USDA, Open Food Facts, Hugging Face datasets), Supabase, PostHog, Netlify, GitHub.
- **Optional later:** *athletedata* (connects Apple Health, Garmin and Oura) could let Claude read your own watch data when testing the exercise features in step 9. Not needed for step 3.
- **Not needed:** nutrition database plugins in the directory (RAMROK and similar) duplicate what the data library already provides.

---

## 6. Pre-test results (SNAPMe, 22 December 2026)

100 US meal photos from SNAPMe (USDA, CC BY-SA 4.0) with known calories, carbs, protein and fat from the participants' food records. Photos were shrunk to 1024 px as the app will do, sent once each with the app's meal schema. Total spend **US$0.51**. Scripts: `tools/accuracy-test/`; summary: `tools/accuracy-test/results/`.

| | Haiku 5.5, low effort | Haiku 5.5, medium effort | **Sonnet 5.5, low effort** |
|---|---|---|---|
| Calories: typical error (median) | 29% | 35% | **27%** |
| Calories within ±25% | 37% | 33% | **48%** |
| Calories: typical bias | +17% (over) | +20% (over) | **+4%** |
| Bias for small / medium / large meals | +26 / +3 / +20% | +37 / +3 / +18% | **+10 / +2 / +3%** |
| Carbs within ±10 g | 61% | 61% | **64%** |
| Carbs within ±15 g | 74% | 73% | **80%** |
| Protein bias | +0.3 g | +0.3 g | +0.1 g |
| Fat typical error (median) | 4.1 g | | 2.9 g |
| Cost per photo | US$0.0003 | US$0.0005 | US$0.0044 |
| Time per photo | 1.6 s | 3.3 s | 2.2 s |

**What we learned**
1. **Sonnet 5.5 is the better choice for meal photos.** More meals land within ±25%, and it has almost no overall bias at any portion size. Haiku over-estimates, especially small meals.
2. **More effort does not help Haiku.** Medium effort was slower and slightly worse. Use low effort.
3. **A calibration factor helps Haiku** (within ±25% rose from 32% to 44% on held-out meals) but does nothing for Sonnet, which is already unbiased.
4. **Neither model reaches our 70% target on its own.** Letting the user confirm the dish and portion stays essential, and that effect is the next thing to measure, on your meals.
5. **The app needs a sanity check.** Once in 100 photos Sonnet returned an impossible value (4,000 g of fat in a milky coffee). The app should check that calories roughly equal 4 × carbs + 4 × protein + 9 × fat, cap impossible values, and re-ask or flag when they don't add up.
6. **Protein was not under-counted here**, unlike in the published studies. That may be because many SNAPMe meals are low in protein, so it still needs checking on South Asian meals.

**Caveats:** US foods only; the right answers come from what participants recorded eating, not from weighing, and a few records don't match their photo. Your weighed South Asian meals will give the real answer.

**Cost impact:** Sonnet for meal photos raises AI cost for a heavy Plus user (90 photos a month) from about US$0.03 to about **US$0.40 a month**. **Decision (22 December 2026): Sonnet 5.5 for every meal photo, free and Plus.** The business and technical plans have been updated with the new costs.

---

## 7. Public South Asian meal photos (searched 22 December 2026)

| Dataset | What it has | Right answers | Verdict |
|---|---|---|---|
| **Indian Thali, Weight Estimation Dataset (WED)** (IIIT Hyderabad, ICVGIP 2025; [code](https://github.com/yasharora102/Indian_Thali_ICVGIP2025), MIT licence) | 282 real canteen thalis, about 1,400 photos, 41 South Indian dishes (rice, phulka, dal, sambar, rasam, rajma, curd, poriyal, biryani, payasam and more) | **Every dish weighed in grams** (`weight_estimation/all_food_data.json`) | **Best match.** Weights are real; nutrients come from multiplying each weight by the INDB/IFCT value per 100 g. Download host `cvit.iiit.ac.in` was not resolving on 22 Dec, so retry or email the authors. |
| Indian Thali Dataset (ITD), same team | 796 plates, 7,900 photos, 50 dishes | Dish outlines only, no weights | Useful only to check dish recognition |
| Sri Lankan food atlas (Jayawardena 2017, [PMC7050724](https://pmc.ncbi.nlm.nih.gov/articles/PMC7050724/)) | Photos of rice and curries at known portion sizes | Weight per photo | Small; good for portion checks on Sri Lankan rice and curry. Licence to check. |
| Pakistani cuisine set (Nutrients 2026, MDPI 18/19/3173) | About 250 photos per dish | Values per 100 g, not per photo | Not usable for portion accuracy |
| **FoodBD** (Bangladesh, BMC Research Notes 2025; [Mendeley 10.17632/xh3ghf3jbg.2](https://data.mendeley.com/datasets/xh3ghf3jbg/2), CC BY 4.0) | 3,523 phone photos of home-style Bangladeshi meals (rice, dal, bhorta, fish and meat curries, roti), 67 dishes | **1,837 photos with calories, carbs, protein, fat, fibre and glycemic load set by a nutrition expert** (weights estimated per ingredient against Bangladeshi serving guides) | **Second test set.** Not weighed, so it measures "does Claude agree with a dietitian". About 330 MB. Mendeley's download page has a bot check, so you need to download it yourself. |
| MM-Food-100K, DiningBench | Large and partly Asian | Nutrients estimated by people or AI | Not ground truth |
| Kaggle and Hugging Face Indian food sets (Khana 130k, IndianFood 156k and others) | Dish photos | Dish names only | Recognition only |

**Download status (22 Dec):** the thali files are offline. The project site's address no longer exists, the university's file-server copy returns "not found", and the Internet Archive kept only a redirect. A background check retries every 30 minutes; if it stays down, email the authors (IIIT Hyderabad).

**Comparison plan:** run Sonnet 5.5 with the same app prompt on three sets and score them the same way:
1. SNAPMe (US, food records), already done: 27% typical calorie error, 48% within ±25%.
2. FoodBD (Bangladeshi home meals, dietitian estimates): about 100 photos, about US$0.50.
3. Indian Thali WED (South Indian canteen, weighed dishes): when available, about US$1.30 for all 282 plates.
If the error is much worse on 2 and 3 than on SNAPMe, the prompt needs South Asian guidance (oil, coconut, ghee, rice density) before launch.

**Earlier plan:** run the WED thalis through the existing pre-test scripts as soon as the download works. That gives a South Asian result in an hour for under US$2. It covers South Indian vegetarian canteen food. Your own 100 meals are still needed for Sri Lankan home cooking, coconut-based curries and mixed plates, but they could drop to about 50.

## 8. FoodBD run (Bangladeshi meals, 22 December 2026)

100 random FoodBD photos with dietitian values (seed 22, at least 50 kcal), Sonnet 5.5 low effort, same prompt and scoring as SNAPMe. Spend **US$0.57**. Results: `tools/accuracy-test/results/foodbd-sonnet-low*`.

| | SNAPMe (US) | FoodBD (Bangladesh) |
|---|---|---|
| Calories within ±25% | 48% | 6% |
| Typical calorie bias | +4% | **+110%** (Sonnet about double the label) |
| Typical meal, label vs Sonnet | | 275 kcal vs 560 kcal |
| Carbs within ±15 g | 80% | 15% |
| Main foods named correctly | | **92%** (rice, roti, dal, egg, fish, chicken) |
| Answers failing the 4/4/9 check | 1 | 1 |

**The labels, not Sonnet, look wrong on portions.** Checked by eye on the worst cases: a full steel plate of panta bhat is labelled 143 kcal (a plate that size holds about 300 g of rice, roughly 400 kcal); two rotis with potato curry are labelled 91 kcal (two rotis alone are about 200 kcal); chicken curry over rice is labelled 167 kcal. The paper says values came from Bangladeshi *standard serving* guides, so the labels seem to describe a standard serving rather than what is on the plate. They add up internally (4/4/9 ratio 0.98), they just describe smaller portions.

**What we can use from it:**
1. Sonnet recognises Bangladeshi home food well (92% of main foods).
2. FoodBD cannot tell us portion accuracy. Do not calibrate on it: the 0.47 "calibration" it suggests would halve real portions.
3. Weighed South Asian data is still missing. That leaves the Indian Thali set (when its server returns) and your own weighed meals. Make them the deciding test, with rice and roti weighed especially carefully, since those carry most of the carbs.
