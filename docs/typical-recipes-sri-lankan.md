# Typical Sri Lankan home recipes: sample run (22 December 2026)

Three dishes, 16 public recipes from YouTube video descriptions and recipe sites, converted to grams and valued with USDA FoodData Central nutrients. Script and every recipe's gram amounts: `tools/recipes/typical_recipes.py`. Cost: about 125 Firecrawl credits.

These are **estimates for dishes nobody weighed** (eaten at a relative's house, a restaurant, a takeaway). They are not right answers for the accuracy test; your weighed meals stay the test.

## Results per 100 g of the finished dish

| Dish | Recipes | kcal | Carbs | Fibre | Protein | Fat | Range (kcal) |
|---|---|---|---|---|---|---|---|
| Parippu (dhal curry) | 5 | **152** | 16.0 g | 3.1 g | 5.8 g | 8.0 g | 132–163 |
| Chicken curry | 6 | **183** | 4.2 g | 1.5 g | 19.5 g | 10.7 g | 169–207 |
| Pol sambol | 5 | **254** | 14.2 g | 7.2 g | 2.8 g | 20.7 g | 210–327 |

What a normal helping comes to, using these medians:
- A ladle of parippu (about 150 g): about 230 kcal and 24 g carbs.
- Two pieces of chicken with gravy (about 150 g): about 275 kcal and 6 g carbs.
- A heaped spoon of pol sambol (about 30 g): about 75 kcal and 4 g carbs.

## What we learned

1. **Oil varies far more than calories.** Cooks used between 5 g and 22 g of oil per 100 g of dry lentils, a four-fold spread. Water and lentils dilute it, so a finished parippu only varies from 132 to 163 kcal per 100 g. A photo can't see oil, but for dhal it matters less than expected.
2. **Coconut milk is the hidden calorie in curries.** In chicken curry, coconut milk and oil together carry about half of the fat. Light coconut milk (one recipe) cuts it noticeably.
3. **Pol sambol is the densest thing on the plate.** About 250 kcal per 100 g, almost all from coconut fat. Small spoonfuls add up, and they are easy for the AI to miss next to a mound of rice.
4. **Carbs in a rice-and-curry plate come mostly from the rice.** Chicken curry has about 4 g of carbs per 100 g and pol sambol about 14 g, but rice has about 28 g. The app's coaching should focus on the rice portion.

## How good these numbers are

- **Amounts were converted from cups and spoons** (for example 1 cup of red lentils = 190 g, 1 cup of grated coconut = 80 g, 1 tablespoon of oil = 13.6 g). Each conversion is listed in the script.
- **Cooked weights were assumed**, because no recipe weighed the pot. Parippu: 3.3 times the dry lentils, plus coconut milk, oil and onion. Chicken: the meat loses 25% of its weight, and added water and a third of the coconut milk boil off. Pol sambol is not cooked. Your weighed pots will replace these assumptions.
- **Two chicken recipes had a missing amount** (oil in one, coconut milk in another). 2 tablespoons and 1 cup were assumed, and these are marked in the script.
- **Chicken was valued as meat only.** Bone-in curry pieces weigh more for the same meat, so real per-100 g values on the plate will be a little lower.
- **Cross-check:** two sites publish their own per-serving calories (Food How dhal 300 kcal, Satyam's Kitchen chicken 838 kcal). Our numbers give the same totals within 5%.

## Sources

Parippu: Island Smile (YouTube 7vNIHOKnK8I), Food Voyageur (5TiR_FpIlt0), Ceylon Kitchen (imj104yq6d4), Everyday Gourmet (miN2S99Zl8Q), Food How (foodhow.com).
Chicken curry: All Can Cook (75GbCc6xM4U), Get Curried (LhpV18Xodlo), Ceylon Kitchen (DnB3LR2NPBw), Twist With A Taste (YDwLy1PQRUo), Island Smile (islandsmile.org), Satyam's Kitchen (satyamskitchen.com).
Pol sambol: Indra Jayasekera, *A Taste of Sri Lanka* (via BigOven), Hungry Lankan, Kugans, Burrata & Bhaturas, and a public Facebook food bloggers group.

## If we scale this up

- **Cost:** YouTube video details cost about 5 credits each, while recipe websites cost about 1. Recipe sites and the ingredient lists in video descriptions give the most for the money. Transcripts are rarely needed.
- **Sinhala and Tamil channels** (Apé Amma, M.R Kitchen, Ceylon Kitchen and others) have millions of views but often put no amounts in the description. Their transcripts could be translated, at extra cost.
- **A 30-dish library** (the common Sri Lankan and South Indian dishes) would cost about 1,000–1,500 credits. It would give the app a "typical recipe" fallback for each dish and a list of the names families really use.
