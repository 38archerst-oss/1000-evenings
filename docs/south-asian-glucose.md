# South Asian glucose research

23 December 2026. What studies from South Asian universities (and of South Asians abroad) report, gathered from published papers. Files:
- `tools/cgm/south-asian/studies.csv`: 17 studies with their key numbers and links.
- `tools/cgm/south-asian/gi_values.csv`: 259 measured GI values (137 Sri Lankan, 122 Indian), each with its original study.
- `tools/cgm/south-asian/gi_by_dish.csv`: those values grouped by 1000 Evenings' dishes (`gi_by_dish.py`).

## What was looked for, and what exists

- **No open raw CGM data from South Asian people was found.** Searches of Zenodo, Figshare, Dryad and Harvard Dataverse turned up nothing. Indian CGM studies (MDRF Chennai, Ultrahuman) publish summary numbers, not the readings.
- **What does exist is published numbers:**
  - CGM averages for Indians with and without pre-diabetes.
  - Studies comparing South Asians and Europeans eating the same food.
  - Hundreds of measured glycaemic index (GI) values for Indian and Sri Lankan foods.

  Published numbers are facts and can be used with a citation. Every row carries its source.
- **Gaps:**
  - Bangladesh: no human GI or CGM studies found.
  - Nepal: only test-tube GI estimates for rice.
  - Pakistan: a few GI studies (one gives values only in a chart).

## Findings

**1. South Asians rise more after the same carbs.**
- **Henry et al. 2008 (Oxford Brookes University and MDRF Chennai):** the glucose drink response was about 40% larger in Asian Indians in Chennai than in white British adults (area 219 against 157).
- **Dong et al. 2026 (London):** healthy South Asians peaked at 8.15 mmol/L after a 75 g glucose drink, against 7.08 for white adults. Fasting glucose was the same in both groups.
- **Hoekx et al. 2026 (Leiden University Medical Center):** young, lean South Asians often had a second glucose peak at 90 minutes after a mixed meal. Europeans had one peak at 30 minutes.
- **Mostafa et al. 2012 (University of Leicester):** at the same risk factors, South Asians had 2-hour glucose about 0.75 mmol/L higher.

**2. But foods rank the same.** In Henry 2008 the GI of each food was the same in Chennai and the UK. International GI tables still show which foods are better or worse, even though South Asians rise higher overall.

**3. A normal day for Indians without diabetes looks like everyone else's.** Chaudhry et al. 2024 (105 urban Indians, 14 days of CGM):
- Average glucose was 5.7 mmol/L without pre-diabetes and 6.2 with it.
- Both groups spent about 95% of the day at 3.9–10 mmol/L.
- Time above 10 mmol/L was 0.1% against 1.4%.
- The standard clinical range didn't separate the two groups; average glucose and the spread did.

**4. Eating curry with the starch lowers the GI.** Medians from the GI values, with few studies each, so treat them as rough:

| Dish | Alone | With curry or sides |
|---|---|---|
| White rice (polished) | 71 (6 values) | 55 (4) |
| Parboiled rice | 70 (5) | 55 (6) |
| Brown rice | 60 (4) | 45 (4) |
| Pittu | 63 (5) | 46 (7) |
| String hoppers | 50 (2) | 48 (8) |
| Idli | 65 (2) | 62 (6) |
| Dosa / thosai | 67 (2) | 65 (6) |
| Chapati / roti | 64 (9) | 88 (2, one Sri Lankan meal) |
| Bread | 80 (5) | 82 (4) |
| Kiribath | 91 (1) | — |
| Leafy porridge (kola kenda) | 38 (2) | — |

George et al. 2015 (University of Glasgow) found the same with chicken curry on rice or chapati.

**5. The same dish can measure very differently between studies.** Chapati ranged from GI 28 to 84, and pittu from 44 to 103. Flour, cooking, portion and the people tested all change it. So GI only says roughly where a food sits. It can't predict one person's rise.

**6. Rice swaps that worked:**
- Parboiled traditional Sri Lankan rice was low GI and polished rice high (University of Sri Jayewardenepura, 2022).
- A high-fibre white rice gave a 34% lower 24-hour glucose response than regular white rice on CGM (MDRF Chennai, 2019).
- Swapping rice for chapati with the same carbs made no difference in a North Indian meal (Delhi, 2020).

**7. Dairy may help in a vegetarian diet.** In healthy Asian Indians on controlled Indian menus (MDRF Chennai, 2025), a lacto-vegetarian diet (curd, paneer, milk) gave slightly lower average glucose than a vegan one, by about 0.3 mmol/L.

## What this means for 1000 Evenings

- **Expect bigger rises in our users** than the US, Spanish and Shah datasets show. Compare each person with their own history, not with Western averages.
- **Keep the 3-hour window.** South Asian curves can have a second peak at 90 minutes.
- **Advice the evidence supports:**
  - Eat curry, dhal or vegetables with the rice, not rice alone.
  - Choose parboiled or red rice over polished white.
  - Watch portion more than whether it's rice or roti.
  - Notice that bread, kiribath and sweet drinks rise fast.
  - For vegetarians, curd and paneer are good protein.
- **Use GI only as a rough band** (low, medium, high). It's never a promise.
- **The data that's still missing:** CGM curves for real South Asian home meals. Only our own users and your own sensor can provide that. A research partnership could too: MDRF Chennai (Dr V. Mohan, Dr V. Sudha) runs exactly these studies.

## Licences and use

- The numbers here are facts reported in papers, recorded with citations.
- The two sources taken in bulk are open access under CC BY:
  - the GI compendium (Henry et al. 2021, Nutr Diabetes);
  - the Indian CGM study (Chaudhry et al. 2024, Sci Rep).
- Abstract-only studies are marked as such in `studies.csv`. Check the full paper before quoting them anywhere public.
