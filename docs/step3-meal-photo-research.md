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
