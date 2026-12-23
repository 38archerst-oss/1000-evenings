# Meal photos, version 2: a ruler in the photo and looked-up nutrition

Three prompt versions, compared on the same photos. Started 23 December 2026. Nothing is deployed: the `analyse-meal` function in the technical plan is not built yet, and the updated Weighed Meals Log is waiting for approval before it is published.

| Version | What the AI does | Where the nutrition comes from |
|---|---|---|
| v1-current | Names foods, guesses grams and nutrition | The AI's guess |
| v2-reference | Same, plus it finds an object of known size, and gives a low-to-high gram range | The AI's guess |
| v3-lookup | Finds the object, names foods, picks the closest food from our list, guesses grams | Code, from reference values with a named source |

## The ruler

The user puts something of known size beside the plate, in both photos. The AI is told to look for it, name it, give the size it assumed, and say whether that size is standard, measured by the user, or a guess.

- Standard sizes: bank-card-sized cards (85.6 × 54 mm, back side up), Australian coins, a 375 mL can, an AA battery, A4 paper (`tools/meal-ai/references.py`).
- Measured once by the user: their plates and bowls (the Recipes tab of the Weighed Meals Log, in centimetres).
- Rough only: fork, spoon, hand, finger, a phone of unknown model. These lower the confidence.
- No object: it falls back to the plate and cutlery with lower confidence. A photo is never rejected.
- Cards: the prompt says never to read or repeat any numbers or names on them.

## The lookup

`tools/meal-ai/foods.csv` (168 foods, rebuilt by `build_foods.py`), in priority order:

1. Your weighed recipes (once exported to `tools/meal-ai/data/user_recipes.json`; valued from their raw ingredients and the weighed cooked pot).
2. The 1000 Evenings recipe library (54 dishes, medians of public recipes).
3. Australian ready meals and packaged foods (Open Food Facts, ODbL; median per dish).
4. Plain foods and ingredients (approximate USDA FoodData Central values; public domain).

A food with no match uses the AI's own per-100 g guess and is labelled "AI estimate". Visible extra fat (a pool of ghee) is added as oil.

**Not imported, and why**
- Australian Food Composition Database (FSANZ): licence based on CC BY-SA 3.0 AU. The share-alike terms could require a database built from it to be shared on the same terms, so this needs a decision first.
- Indian Food Composition Tables 2017 (NIN, ICMR): copyrighted, with no open licence found. Needs written permission from NIN. Unofficial copies online are not used.
- Sri Lankan tables: no openly licensed table found yet.
- Cookbooks: only books you own, as facts with book and page, once you list them.

## First result: FoodBD, 100 photos (23 Dec)

| Version | Meals within 25% of true calories | Median calorie error | Median bias | Cost |
|---|---|---|---|---|
| v1-current | 6% | 110% | +110% | US$0.57 |
| v3-lookup | 5% | 126% | +126% | US$0.98 |

The lookup matched 97% of foods to the list, but did not help here, for two reasons:

- **Weight is the big error.** The AI put about 435 g on a median plate. At these dishes' calories per 100 g, the dataset's answers imply about 200 g. Looking up nutrition cannot fix grams.
- **FoodBD's answers describe standard servings, not the food on the plate** (found when it was first run), so it cannot judge portions or the ruler. FoodBD photos also have no ruler in them (the AI found one in 1 of 100).
- Our recipe values were about 15% richer per 100 g than the AI's own guesses on these plates. Whether ours or the AI's are closer can only be judged on weighed meals.

So the real test is the Weighed Meals Log, with a ruler in the photos.

## The real test

Once about 30 meals are logged with a coin, card or can in both photos:

1. Export the meals and photos: Claude reads them from the Weighed Meals Log into `tools/meal-ai/data/` (git-ignored).
2. Run all three versions on the same photos:
   `python tools/accuracy-test/compare_variants.py --meals tools/meal-ai/data/meals.json --meal-photos tools/meal-ai/data/photos --refs tools/meal-ai/data/references.json --out tools/accuracy-test/results/compare-weighed`
3. The scale weights are the right answers and are never sent to the AI. The report gives the average gram error per meal and the share of meals within 25% of true calories (target 70%).
4. Keep whichever version wins, even if it is v1.

Cost: about US$0.006 per photo for v1 and v2 and about US$0.010 for v3, so under US$1 for 50 meals across all three.

## Files

- `tools/meal-ai/prompt.py`: all three prompts and their answer formats.
- `tools/meal-ai/references.py`: the known-size objects.
- `tools/meal-ai/build_foods.py`, `foods.csv`, `lookup.py`: the lookup.
- `tools/meal-ai/sync_log_prompt.py`: copies v2-reference into the Weighed Meals Log page, and fails if the two ever differ.
- `tools/meal-ai/tests/`: 17 tests (matching, arithmetic, recipe values, prompts, wellness wording).
- `tools/accuracy-test/compare_variants.py`: the comparison; `run_test.py` now reads v1 from `prompt.py`.
